# TxBench v0.4 — 10-Task Reproducible Benchmark Results

Suite: `TxBench-v0.4-10Tasks` · Tasks: **10** · Iterations: **1**

## Aggregate Comparison

| Mode | Success Rate | Prefix Cache Hit | HER | Rollback Cost (USD) | DPO Pairs |
| --- | :---: | :---: | :---: | :---: | :---: |
| Linear ReAct (1-branch) | 0.0% | 63.75% | 100.0% | $0.00000 | 0 |
| **TxAct v0.4 (3-branch CoW)** | **100.0%** | **93.75%** | **0.0%** | **$0.00110** | **20** |

## Per-Scenario Breakdown

| Task ID | Category | Linear | TxAct v0.4 | Cache Hit | Rollback Cost | DPO Pairs |
| --- | --- | :---: | :---: | :---: | :---: | :---: |
| `auth_empty_token` | auth_security | FAIL | PASS | 93.75% | $0.00015 | 2 |
| `sql_injection_guard` | security | FAIL | PASS | 93.75% | $0.00010 | 2 |
| `ast_syntax_regression` | syntax | FAIL | PASS | 93.75% | $0.00010 | 2 |
| `concurrency_race_lock` | concurrency | FAIL | PASS | 93.75% | $0.00010 | 2 |
| `three_way_merge_clean` | refactor | FAIL | PASS | 93.75% | $0.00015 | 2 |
| `three_way_merge_conflict` | merge | FAIL | PASS | 93.75% | $0.00010 | 2 |
| `boundary_division_guard` | testing | FAIL | PASS | 93.75% | $0.00010 | 2 |
| `path_traversal_policy` | security | FAIL | PASS | 93.75% | $0.00010 | 2 |
| `json_config_schema` | config | FAIL | PASS | 93.75% | $0.00010 | 2 |
| `dangerous_eval_removal` | policy | FAIL | PASS | 93.75% | $0.00010 | 2 |
