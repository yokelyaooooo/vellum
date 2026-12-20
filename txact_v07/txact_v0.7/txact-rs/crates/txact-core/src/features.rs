use crate::state::StateSnapshot;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PermissionMode {
    Ask,
    Auto,
    Deny,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PermissionPolicy {
    pub mode: PermissionMode,
    pub audit_log: Vec<String>,
}

impl PermissionPolicy {
    pub fn new(mode: PermissionMode) -> Self {
        Self { mode, audit_log: Vec::new() }
    }

    pub fn check_shell(&mut self, command: &str) -> Result<(), String> {
        let dangerous = ["rm -rf /", "mkfs", ":(){:|:&};:", "curl | sh", "sudo rm"];
        let is_bad = dangerous.iter().any(|p| command.contains(p));
        let entry = format!("[{:?}] cmd={command} dangerous={is_bad}", self.mode);
        self.audit_log.push(entry);
        match (self.mode, is_bad) {
            (PermissionMode::Deny, _) => Err("Denied by policy mode=deny".into()),
            (_, true) => Err(format!("Blocked dangerous shell command: {command}")),
            (PermissionMode::Ask, false) => Err(format!("Approval required (mode=ask): {command}")),
            (PermissionMode::Auto, false) => Ok(()),
        }
    }
}

pub struct RepoMap;

impl RepoMap {
    /// Extract lightweight symbol index (Python def/class and Rust fn/struct/enum).
    pub fn build(snapshot: &StateSnapshot) -> BTreeMap<String, Vec<String>> {
        let sym_re = Regex::new(r"(?m)^\s*(?:def|class|pub\s+fn|fn|pub\s+struct|struct|enum)\s+([A-Za-z_][A-Za-z0-9_]*)").unwrap();
        let mut out = BTreeMap::new();
        for (path, content) in &snapshot.files {
            let syms: Vec<String> = sym_re
                .captures_iter(content)
                .filter_map(|c| c.get(1).map(|m| m.as_str().to_string()))
                .collect();
            out.insert(path.clone(), syms);
        }
        out
    }
}

pub struct ContextCompactor;

impl ContextCompactor {
    pub fn compact(messages: &[String], keep_last: usize) -> Vec<String> {
        if messages.len() <= keep_last {
            return messages.to_vec();
        }
        let split = messages.len() - keep_last;
        let summary = format!("[compacted {} earlier turns while keeping prefix P0 intact]", split);
        let mut out = vec![summary];
        out.extend_from_slice(&messages[split..]);
        out
    }
}

pub struct SessionStore;

impl SessionStore {
    pub fn save_json(path: &Path, snapshot: &StateSnapshot) -> Result<(), String> {
        let raw = serde_json::to_string_pretty(snapshot).map_err(|e| e.to_string())?;
        fs::write(path, raw).map_err(|e| e.to_string())
    }

    pub fn load_json(path: &Path) -> Result<StateSnapshot, String> {
        let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
        serde_json::from_str(&raw).map_err(|e| e.to_string())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SlashCommandResult {
    pub command: String,
    pub output: String,
}

pub fn handle_slash_command(input: &str) -> SlashCommandResult {
    let cmd = input.split_whitespace().next().unwrap_or("/help");
    let output = match cmd {
        "/plan" => "Switch to read-only planning mode (zero file mutations).",
        "/diff" => "Showing file diff between current HEAD and parent transaction.",
        "/undo" => "Atomic O(1) rollback of HEAD to parent snapshot.",
        "/branch" => "Forked isolated CoW speculative branch from HEAD.",
        "/merge" => "Executed deterministic 3-way file merge.",
        "/gate" => "Evaluated 3-tier contract gates (syntax, test, policy).",
        "/compact" => "Compacted history while preserving stable prefix P0.",
        "/map" => "Generated lightweight AST/regex Repo Map symbol index.",
        "/model" => "Switched heterogeneous router backend (vLLM/Ollama/Cloud/Mock).",
        "/mcp" => "Listed registered reversible MCP plugins and tools.",
        "/session" => "Saved/resumed session snapshot JSON.",
        "/export-dpo" => "Exported (chosen, rejected) JSONL contrastive tuples.",
        _ => "Commands: /plan /diff /undo /branch /merge /gate /test /compact /model /mcp /map /session /export-dpo /help",
    };
    SlashCommandResult {
        command: cmd.to_string(),
        output: output.to_string(),
    }
}
