use crate::state::StateSnapshot;
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GateCheck {
    pub tier: String,
    pub name: String,
    pub passed: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VerificationResult {
    pub passed: bool,
    pub score: f64,
    pub checks: BTreeMap<String, bool>,
    pub gate_details: Vec<GateCheck>,
    pub diagnostics: Vec<String>,
    pub estimated_rollback_cost_usd: f64,
}

pub struct Contract {
    pub name: String,
    pub required_files: Vec<String>,
    pub rollback_unit_cost_usd: f64,
}

impl Contract {
    pub fn evaluate(&self, before: &StateSnapshot, after: &StateSnapshot) -> VerificationResult {
        let mut details = Vec::new();
        let mut checks = BTreeMap::new();
        let mut diagnostics = Vec::new();

        let secret_re = Regex::new(r"(?i)(api[_-]?key|secret[_-]?key|password)\s*=\s*['\x22][^'\x22]{6,}['\x22]").unwrap();
        let eval_re = Regex::new(r"(?<![A-Za-z0-9_.])eval\s*\(").unwrap();

        for (path, content) in &after.files {
            // Tier 1: basic delimiter balance syntax gate
            let balanced = content.matches('(').count() == content.matches(')').count()
                && content.matches('{').count() == content.matches('}').count();
            let syntax_ok = balanced && !content.contains("def ") || content.contains(':');
            details.push(GateCheck {
                tier: "syntax".into(),
                name: format!("syntax:{path}"),
                passed: syntax_ok,
                detail: if syntax_ok { "Balanced syntax".into() } else { "Unbalanced syntax or missing colon".into() },
            });

            // Tier 3: policy & secret leak gate
            let leaked = secret_re.is_match(content);
            details.push(GateCheck {
                tier: "policy".into(),
                name: format!("no_secret:{path}"),
                passed: !leaked,
                detail: if !leaked { "No secret detected".into() } else { "Potential hardcoded secret".into() },
            });

            let has_eval = eval_re.is_match(content);
            details.push(GateCheck {
                tier: "policy".into(),
                name: format!("no_eval:{path}"),
                passed: !has_eval,
                detail: if !has_eval { "Safe call surface".into() } else { "Disallowed bare eval()".into() },
            });
        }

        for req in &self.required_files {
            let exists = after.files.contains_key(req);
            details.push(GateCheck {
                tier: "test".into(),
                name: format!("exists:{req}"),
                passed: exists,
                detail: if exists { "Present".into() } else { "Missing required file".into() },
            });
        }

        for d in &details {
            checks.insert(d.name.clone(), d.passed);
            if !d.passed {
                diagnostics.push(format!("[{}] {}: {}", d.tier, d.name, d.detail));
            }
        }

        let passed = !details.is_empty() && details.iter().all(|g| g.passed);
        let ok_count = details.iter().filter(|g| g.passed).count() as f64;
        let score = if details.is_empty() { 0.0 } else { ok_count / details.len() as f64 };
        let changed = before.diff_keys(after).len().max(1) as f64;
        let rb_cost = if passed { 0.0 } else { self.rollback_unit_cost_usd * changed };

        VerificationResult {
            passed,
            score,
            checks,
            gate_details: details,
            diagnostics,
            estimated_rollback_cost_usd: rb_cost,
        }
    }
}
