"""Runnable example: Streamlit chat UI backed by EphemeralRAG.

Run with:
    streamlit run examples/streamlit/app.py
"""

from __future__ import annotations

import asyncio

import streamlit as st

from ephemeralrag import CustomRAGAdapter, EphemeralRAG, RAGResponse


@st.cache_resource
def get_memory_engine() -> EphemeralRAG:
    return EphemeralRAG()


def main() -> None:
    st.set_page_config(page_title="EphemeralRAG Streamlit Demo")
    st.title("EphemeralRAG — RAM-Only Chat Memory")

    engine = get_memory_engine()
    adapter = CustomRAGAdapter(
        lambda q, h: RAGResponse(
            answer=f"Echo with {len(h)} prior messages in RAM: {q}",
            sources=["local-docs"],
        )
    )

    if "session_id" not in st.session_state:
        st.session_state.session_id = str(engine.create_session().session_id)

    session = engine.get_session(st.session_state.session_id)
    st.caption(f"Active RAM Session: `{session.session_id}`")

    if st.button("End Session & Clear RAM"):
        asyncio.run(session.close())
        st.session_state.session_id = str(engine.create_session().session_id)
        st.rerun()

    for msg in session.get_history():
        with st.chat_message(msg.role):
            st.write(msg.content)

    if prompt := st.chat_input("Ask a question..."):
        response = asyncio.run(session.ask(prompt, rag=adapter))
        with st.chat_message("user"):
            st.write(prompt)
        with st.chat_message("assistant"):
            st.write(response.answer)


if __name__ == "__main__":
    main()
