# LangChain Integration

Install optional support:
```bash
pip install "ephemeralrag[langchain]"
```

Wrap any LangChain `Runnable` implementing `ainvoke` or `invoke` with `LangChainAdapter(chain)`.
See `examples/langchain/rag_chain.py`.
