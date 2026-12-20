.PHONY: test gui tui bench rust run-sample clean

PYTHON ?= python3

test:
	$(PYTHON) -m unittest discover -s tests -v

gui:
	$(PYTHON) -m txact gui

tui:
	$(PYTHON) -m txact tui

bench:
	$(PYTHON) -m txact bench --iterations 5

run-sample:
	$(PYTHON) -m txact run --sample-fix

rust:
	cd txact-rs && cargo check --workspace && cargo test --workspace

clean:
	find . -name "__pycache__" -type d -exec rm -rf {} +
	rm -rf build dist *.egg-info .txact_worktrees
