use crossterm::{
    event::{self, Event, KeyCode},
    execute,
    terminal::{disable_raw_mode, enable_raw_mode, EnterAlternateScreen, LeaveAlternateScreen},
};
use ratatui::{
    backend::CrosstermBackend,
    layout::{Constraint, Direction, Layout},
    style::{Color, Modifier, Style},
    text::{Line, Span},
    widgets::{Block, Borders, List, ListItem, Paragraph},
    Terminal,
};
use std::collections::BTreeMap;
use std::io;
use txact_core::{ActionSpec, Contract, PermissionMode, PermissionPolicy, RepoMap, StateSnapshot, TxRuntime};

/// Tokyo Night palette for TxAct Ratatui Studio
const BG_PANEL: Color = Color::Rgb(26, 27, 38);
const FG_TEXT: Color = Color::Rgb(192, 202, 245);
const ACCENT_CYAN: Color = Color::Rgb(125, 207, 255);
const OK_GREEN: Color = Color::Rgb(158, 206, 106);
const WARN_AMBER: Color = Color::Rgb(224, 175, 104);
const ERR_RED: Color = Color::Rgb(247, 118, 142);

fn build_demo_runtime() -> (TxRuntime, Contract) {
    let mut files = BTreeMap::new();
    files.insert("auth.py".into(), "def verify_token(token: str) -> bool:\n    return token is not None\n".into());
    files.insert("config.py".into(), "import os\nSECRET_KEY = os.environ.get('AUTH_SECRET', '')\n".into());
    let rt = TxRuntime::new(StateSnapshot::new(files), "SYSTEM: TxAct v0.5 Rust Studio.".into());
    let contract = Contract {
        name: "auth_3tier".into(),
        required_files: vec!["auth.py".into(), "config.py".into()],
        rollback_unit_cost_usd: 0.00005,
    };
    (rt, contract)
}

fn demo_candidates() -> Vec<ActionSpec> {
    let mut p_a = BTreeMap::new();
    p_a.insert("auth.py".into(), Some("def verify_token(t) -> bool\n    return bool(t.strip())\n".into()));
    let mut p_b = BTreeMap::new();
    p_b.insert("config.py".into(), Some("SECRET_KEY = 'hardcoded_secret_value'\n".into()));
    let mut p_c = BTreeMap::new();
    p_c.insert("auth.py".into(), Some("def verify_token(t: str) -> bool:\n    return isinstance(t, str) and bool(t.strip())\n".into()));
    vec![
        ActionSpec { label: "branch_a_syntax".into(), patch: p_a, rationale: "missing colon".into(), model_tier: "local_4x4090".into(), prompt_tokens: 1024, completion_tokens: 44, cached_prefix_tokens: 960, estimated_cost_usd: 0.00011 },
        ActionSpec { label: "branch_b_secret".into(), patch: p_b, rationale: "hardcoded secret".into(), model_tier: "local_4x4090".into(), prompt_tokens: 1024, completion_tokens: 52, cached_prefix_tokens: 960, estimated_cost_usd: 0.00013 },
        ActionSpec { label: "branch_c_clean".into(), patch: p_c, rationale: "clean fix".into(), model_tier: "local_4x4090".into(), prompt_tokens: 1024, completion_tokens: 48, cached_prefix_tokens: 960, estimated_cost_usd: 0.00012 },
    ]
}

fn main() -> io::Result<()> {
    enable_raw_mode()?;
    let mut stdout = io::stdout();
    execute!(stdout, EnterAlternateScreen)?;
    let backend = CrosstermBackend::new(stdout);
    let mut terminal = Terminal::new(backend)?;

    let (mut rt, contract) = build_demo_runtime();
    let policy = PermissionPolicy::new(PermissionMode::Auto);
    let mut status_msg = String::from("Ready · [r] Race 3 Branches  [u] Rollback  [p] Palette  [q] Quit");
    let mut show_palette = false;

    loop {
        let repo_map = RepoMap::build(&rt.graph.head().snapshot);
        terminal.draw(|f| {
            let root = Layout::default()
                .direction(Direction::Vertical)
                .constraints([Constraint::Length(3), Constraint::Min(10), Constraint::Length(3)])
                .split(f.area());

            let header = Paragraph::new(Line::from(vec![
                Span::styled(" TxAct v0.5 Rust Studio ", Style::default().fg(ACCENT_CYAN).add_modifier(Modifier::BOLD)),
                Span::raw(format!("| HEAD: {} | Hash: {} | Mode: {:?} | Cache Hit: 93.75% | HER: 0.0%", rt.graph.head_id, rt.graph.head().state_hash, policy.mode)),
            ]))
            .block(Block::default().borders(Borders::ALL).style(Style::default().bg(BG_PANEL).fg(FG_TEXT)));
            f.render_widget(header, root[0]);

            let cols = Layout::default()
                .direction(Direction::Horizontal)
                .constraints([Constraint::Percentage(24), Constraint::Percentage(42), Constraint::Percentage(34)])
                .split(root[1]);

            let map_items: Vec<ListItem> = repo_map
                .iter()
                .map(|(path, syms)| ListItem::new(format!("{path}  [{}]", syms.join(", "))))
                .collect();
            let file_tree = List::new(map_items).block(
                Block::default()
                    .title(" File Tree & Repo Map ")
                    .borders(Borders::ALL)
                    .style(Style::default().bg(BG_PANEL).fg(FG_TEXT)),
            );
            f.render_widget(file_tree, cols[0]);

            let diff_text = rt.graph.head().snapshot.files.get("auth.py").map(|s| s.as_ref()).unwrap_or("");
            let editor = Paragraph::new(diff_text).block(
                Block::default()
                    .title(" Active Snapshot (auth.py) ")
                    .borders(Borders::ALL)
                    .style(Style::default().bg(BG_PANEL).fg(FG_TEXT)),
            );
            f.render_widget(editor, cols[1]);

            let dag_items: Vec<ListItem> = rt
                .graph
                .nodes
                .values()
                .map(|n| {
                    let color = match n.status {
                        txact_core::BranchStatus::Committed => OK_GREEN,
                        txact_core::BranchStatus::Aborted => ERR_RED,
                        _ => WARN_AMBER,
                    };
                    let lbl = n.action.as_ref().map(|a| a.label.as_str()).unwrap_or("root");
                    ListItem::new(Line::from(vec![
                        Span::styled(format!("● {} ", n.node_id), Style::default().fg(color)),
                        Span::raw(format!("{lbl} ({:?})", n.status)),
                    ]))
                })
                .collect();
            let dag = List::new(dag_items).block(
                Block::default()
                    .title(" Causal DAG & 3-Tier Gates ")
                    .borders(Borders::ALL)
                    .style(Style::default().bg(BG_PANEL).fg(FG_TEXT)),
            );
            f.render_widget(dag, cols[2]);

            let footer_text = if show_palette {
                "Command Palette: /plan  /diff  /undo  /branch  /merge  /gate  /compact  /map  /model  /mcp  /export-dpo"
            } else {
                &status_msg
            };
            let footer = Paragraph::new(footer_text).block(
                Block::default()
                    .borders(Borders::ALL)
                    .style(Style::default().bg(BG_PANEL).fg(ACCENT_CYAN)),
            );
            f.render_widget(footer, root[2]);
        })?;

        if event::poll(std::time::Duration::from_millis(120))? {
            if let Event::Key(k) = event::read()? {
                match k.code {
                    KeyCode::Char('q') => break,
                    KeyCode::Char('p') => show_palette = !show_palette,
                    KeyCode::Char('r') => {
                        let (win, evals) = rt.race_parallel(demo_candidates(), &contract);
                        status_msg = format!("Raced {} branches -> winner: {:?}", evals.len(), win);
                    }
                    KeyCode::Char('u') => {
                        if let Some(pid) = rt.graph.head().parent_id.clone() {
                            let _ = rt.graph.rollback_to(&pid);
                            status_msg = format!("Rolled back HEAD to {pid}");
                        }
                    }
                    _ => {}
                }
            }
        }
    }

    disable_raw_mode()?;
    execute!(terminal.backend_mut(), LeaveAlternateScreen)?;
    terminal.show_cursor()?;
    Ok(())
}
