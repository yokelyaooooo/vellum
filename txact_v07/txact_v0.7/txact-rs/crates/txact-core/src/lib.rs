pub mod contracts;
pub mod features;
pub mod graph;
pub mod state;

pub use contracts::{Contract, GateCheck, VerificationResult};
pub use features::{ContextCompactor, PermissionMode, PermissionPolicy, RepoMap, SessionStore, SlashCommandResult, handle_slash_command};
pub use graph::{ActionSpec, BranchStatus, CausalGraph, TxNode, TxRuntime};
pub use state::{MergeResult, StateSnapshot};
