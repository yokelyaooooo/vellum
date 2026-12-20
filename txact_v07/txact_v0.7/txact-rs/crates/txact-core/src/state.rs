use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::Arc;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StateSnapshot {
    pub files: BTreeMap<String, Arc<str>>,
    pub metadata: BTreeMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MergeResult {
    pub merged: StateSnapshot,
    pub conflicts: Vec<String>,
    pub auto_merged_files: Vec<String>,
}

impl MergeResult {
    pub fn ok(&self) -> bool {
        self.conflicts.is_empty()
    }
}

impl StateSnapshot {
    pub fn new(files: BTreeMap<String, String>) -> Self {
        let shared = files.into_iter().map(|(k, v)| (k, Arc::<str>::from(v))).collect();
        Self {
            files: shared,
            metadata: BTreeMap::new(),
        }
    }

    pub fn content_hash(&self) -> String {
        let mut hasher = Sha256::new();
        for (k, v) in &self.files {
            hasher.update(k.as_bytes());
            hasher.update(b"\0");
            hasher.update(v.as_bytes());
            hasher.update(b"\n");
        }
        for (k, v) in &self.metadata {
            hasher.update(k.as_bytes());
            hasher.update(b"=");
            hasher.update(v.as_bytes());
            hasher.update(b";");
        }
        let digest = hasher.finalize();
        hex::encode(&digest[..6])
    }

    /// Copy-on-write transition sharing unchanged file buffers via `Arc<str>`.
    pub fn apply_patch(&self, updates: &BTreeMap<String, Option<String>>) -> Self {
        let mut next = self.files.clone();
        for (path, content) in updates {
            match content {
                Some(text) => {
                    next.insert(path.clone(), Arc::<str>::from(text.as_str()));
                }
                None => {
                    next.remove(path);
                }
            }
        }
        Self {
            files: next,
            metadata: self.metadata.clone(),
        }
    }

    pub fn diff_keys(&self, other: &Self) -> Vec<String> {
        let mut keys = BTreeSet::new();
        keys.extend(self.files.keys().cloned());
        keys.extend(other.files.keys().cloned());
        keys.into_iter()
            .filter(|k| self.files.get(k).map(|s| s.as_ref()) != other.files.get(k).map(|s| s.as_ref()))
            .collect()
    }

    pub fn three_way_merge(base: &Self, ours: &Self, theirs: &Self) -> MergeResult {
        let mut keys = BTreeSet::new();
        keys.extend(base.files.keys().cloned());
        keys.extend(ours.files.keys().cloned());
        keys.extend(theirs.files.keys().cloned());

        let mut merged_files = BTreeMap::new();
        let mut conflicts = Vec::new();
        let mut auto_merged = Vec::new();

        for key in keys {
            let b = base.files.get(&key).map(|s| s.as_ref());
            let o = ours.files.get(&key).map(|s| s.as_ref());
            let t = theirs.files.get(&key).map(|s| s.as_ref());

            if o == t {
                if let Some(val) = o {
                    merged_files.insert(key, Arc::<str>::from(val));
                }
            } else if o == b {
                if let Some(val) = t {
                    merged_files.insert(key.clone(), Arc::<str>::from(val));
                }
                auto_merged.push(key);
            } else if t == b {
                if let Some(val) = o {
                    merged_files.insert(key.clone(), Arc::<str>::from(val));
                }
                auto_merged.push(key);
            } else {
                conflicts.push(key.clone());
                let marker = format!(
                    "<<<<<<< OURS\n{}\n=======\n{}\n>>>>>>> THEIRS\n",
                    o.unwrap_or(""),
                    t.unwrap_or("")
                );
                merged_files.insert(key, Arc::<str>::from(marker));
            }
        }

        MergeResult {
            merged: Self {
                files: merged_files,
                metadata: ours.metadata.clone(),
            },
            conflicts,
            auto_merged_files: auto_merged,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_cow_and_three_way_merge() {
        let mut base_map = BTreeMap::new();
        base_map.insert("a.py".into(), "x = 1\n".into());
        base_map.insert("b.py".into(), "y = 1\n".into());
        let base = StateSnapshot::new(base_map);

        let mut p1 = BTreeMap::new();
        p1.insert("a.py".into(), Some("x = 2\n".into()));
        let ours = base.apply_patch(&p1);

        let mut p2 = BTreeMap::new();
        p2.insert("b.py".into(), Some("y = 3\n".into()));
        let theirs = base.apply_patch(&p2);

        let merged = StateSnapshot::three_way_merge(&base, &ours, &theirs);
        assert!(merged.ok());
        assert_eq!(merged.merged.files.get("a.py").map(|s| s.as_ref()), Some("x = 2\n"));
        assert_eq!(merged.merged.files.get("b.py").map(|s| s.as_ref()), Some("y = 3\n"));
    }
}
