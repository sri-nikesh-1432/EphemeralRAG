# Contributing to EphemeralRAG

Thank you for your interest in contributing to EphemeralRAG!

## Development Setup

```bash
git clone https://github.com/sri-nikesh-1432/EphemeralRAG.git
cd EphemeralRAG
python -m venv .venv
# Activate your virtual environment, then:
pip install -e ".[dev]"
```

## Running Checks

```bash
pytest
ruff check src tests
mypy src
```

## Architectural Rules

Please keep these core principles intact in all contributions:
1. **RAM-only**: Never introduce disk, file, or database persistence for conversation messages.
2. **Strict isolation**: Never store messages from multiple sessions in a shared collection.
3. **Full history**: Never silently truncate, drop, or summarize messages in default mode.
4. **Adapter independence**: Keep `ephemeralrag.core` free of mandatory LLM or vector-DB dependencies.
5. **Type safety**: All public functions and classes must have complete type annotations.
