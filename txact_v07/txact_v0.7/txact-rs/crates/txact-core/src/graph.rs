use crate::contracts::{Contract, VerificationResult};
use crate::state::StateSnapshot;
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::time::Instant;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BranchStatus {
    Pending,
    Running,
    Committed,
    Aborted,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActionSpec {
    pub label: String,
    pub patch: BTreeMap<String, Option<String>>,
    pub rationale: String,
    pub model_tier: String,
    pub prompt_tokens: usize,
    pub completion_tokens: usize,
    pub cached_prefix_tokens: usize,
    pub estimated_cost_usd: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TxNode {
    pub node_id: String,
    pub parent_id: Option<String>,
    pub depth: usize,
    pub action: Option<ActionSpec>,
    pub snapshot: StateSnapshot,
    pub state_hash: String,
    pub status: BranchStatus,
    pub verification: Option<VerificationResult>,
    pub elapsed_ms: f64,
    pub error_message: Option<String>,
}

pub struct CausalGraph {
    pub nodes: BTreeMap<String, TxNode>,
    pub children: BTreeMap<String, Vec<String>>,
    pub head_id: String,
}

impl CausalGraph {
    pub fn new(initial: StateSnapshot) -> Self {
        let hash = initial.content_hash();
        let root = TxNode {
            node_id: "tx_root".into(),
            parent_id: None,
            depth: 0,
            action: None,
            snapshot: initial,
            state_hash: hash,
            status: BranchStatus::Committed,
            verification: None,
            elapsed_ms: 0.0,
            error_message: None,
        };
        let mut nodes = BTreeMap::new();
        let mut children = BTreeMap::new();
        nodes.insert("tx_root".into(), root);
        children.insert("tx_root".into(), Vec::new());
        Self {
            nodes,
            children,
            head_id: "tx_root".into(),
        }
    }

    pub fn head(&self) -> &TxNode {
        &self.nodes[&self.head_id]
    }

    pub fn rollback_to(&mut self, target_id: &str) -> Result<&TxNode, String> {
        if !self.nodes.contains_key(target_id) {
            return Err(format!("Unknown transaction: {target_id}"));
        }
        self.head_id = target_id.to_string();
        Ok(&self.nodes[&self.head_id])
    }

    pub fn build_prefix_context(&self, stable_prefix: &str, node_id: &str) -> String {
        let mut chain = Vec::new();
        let mut cur = Some(node_id.to_string());
        while let Some(id) = cur {
            if let Some(node) = self.nodes.get(&id) {
                if node.status == BranchStatus::Committed {
                    if let Some(act) = &node.action {
                        chain.push(format!("[{}] {}: {}", node.node_id, act.label, act.rationale));
                    }
                }
                cur = node.parent_id.clone();
            } else {
                break;
            }
        }
        chain.reverse();
        if chain.is_empty() {
            stable_prefix.to_string()
        } else {
            format!("{stable_prefix}\n\n# Committed Deltas\n{}", chain.join("\n"))
        }
    }
}

pub struct TxRuntime {
    pub graph: CausalGraph,
    pub stable_prefix: String,
    pub seq: usize,
}

impl TxRuntime {
    pub fn new(initial: StateSnapshot, stable_prefix: String) -> Self {
        Self {
            graph: CausalGraph::new(initial),
            stable_prefix,
            seq: 0,
        }
    }

    /// Evaluate multiple speculative branches in parallel with Rayon.
    pub fn race_parallel(&mut self, candidates: Vec<ActionSpec>, contract: &Contract) -> (Option<String>, Vec<TxNode>) {
        let parent_id = self.graph.head_id.clone();
        let parent_snap = self.graph.head().snapshot.clone();
        let parent_depth = self.graph.head().depth;
        let base_seq = self.seq;
        self.seq += candidates.len();

        let evaluated: Vec<TxNode> = candidates
            .into_par_iter()
            .enumerate()
            .map(|(idx, action)| {
                let t0 = Instant::now();
                let candidate_snap = parent_snap.apply_patch(&action.patch);
                let verdict = contract.evaluate(&parent_snap, &candidate_snap);
                let status = if verdict.passed { BranchStatus::Committed } else { BranchStatus::Aborted };
                let final_snap = if verdict.passed { candidate_snap } else { parent_snap.clone() };
                let hash = final_snap.content_hash();
                let err = if verdict.passed { None } else { Some(verdict.diagnostics.join("; ")) };
                TxNode {
                    node_id: format!("tx_{:04}", base_seq + idx + 1),
                    parent_id: Some(parent_id.clone()),
                    depth: parent_depth + 1,
                    action: Some(action),
                    snapshot: final_snap,
                    state_hash: hash,
                    status,
                    verification: Some(verdict),
                    elapsed_ms: t0.elapsed().as_secs_f64() * 1000.0,
                    error_message: err,
                }
            })
            .collect();

        let mut winner_id: Option<String> = None;
        let mut best_score = -1.0_f64;

        for node in &evaluated {
            if node.status == BranchStatus::Committed {
                let score = node.verification.as_ref().map(|v| v.score).unwrap_or(0.0);
                if score > best_score {
                    best_score = score;
                    winner_id = Some(node.node_id.clone());
                }
            }
            self.graph.children.entry(parent_id.clone()).or_default().push(node.node_id.clone());
            self.graph.children.insert(node.node_id.clone(), Vec::new());
            self.graph.nodes.insert(node.node_id.clone(), node.clone());
        }

        if let Some(ref wid) = winner_id {
            for node in &evaluated {
                if &node.node_id != wid && node.status == BranchStatus::Committed {
                    if let Some(n) = self.graph.nodes.get_mut(&node.node_id) {
                        n.status = BranchStatus::Aborted;
                        n.error_message = Some("Superseded by higher-scoring branch".into());
                    }
                }
            }
            self.graph.head_id = wid.clone();
        }
        (winner_id, evaluated)
    }
}
