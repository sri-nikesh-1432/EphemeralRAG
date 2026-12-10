# Performance

Run reproducible local benchmarks with:
```bash
python benchmarks/run_benchmarks.py --sessions 100 --turns 5 25
```
Or via the CLI:
```bash
ephemeralrag benchmark --sessions 200 --turns 10
```
EphemeralRAG uses `__slots__` on data models and O(1) per-session byte accounting to keep in-memory overhead minimal.
