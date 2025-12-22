# AI Automation Assistant (n8n · Pinecone · OpenAI · Gmail)

This project demonstrates an AI-driven automation system built with **n8n** that combines conversational AI, document-grounded retrieval (RAG), and real operational actions such as email sending.

The system is intentionally designed as **three separate workflows**, each with a single responsibility, to clearly separate AI reasoning from deterministic execution.

---

## Problem

In many organizations, important information (e.g. contact details, internal notes, feedback) lives inside documents, while actions such as email communication are handled manually.

Traditional chatbots:
- cannot safely access internal documents,
- cannot reliably trigger business actions,
- mix probabilistic AI reasoning with deterministic operations.

This leads to inefficiency, errors, and poor scalability.

---

## Solution

This project introduces an **AI Automation Assistant** that:
- understands natural-language requests,
- retrieves factual information from internal documents using **Retrieval-Augmented Generation (RAG)**,
- and triggers controlled, deterministic workflows (e.g. sending emails).

To ensure safety and maintainability, the solution is split into **three decoupled workflows**.

---

## Architecture Overview

### 1️⃣ Document Ingestion Workflow  
**(`mail to pinecone`)**

**Responsibility:**  
Prepare internal documents for semantic search.

**What it does:**
- Fetches a Google Docs document containing names and email addresses
- Splits the document into small text chunks
- Generates OpenAI embeddings
- Stores vectors in a Pinecone index (`docs-mail` namespace)

**Why it exists:**  
Keeps data ingestion and indexing separate from runtime AI logic.

---

### 2️⃣ AI Reasoning & Interaction Workflow  
**(`mail agent pinecone`)**

**Responsibility:**  
Act as the conversational AI layer.

**What it does:**
- Receives chat messages inside n8n
- Uses an AI Agent powered by OpenAI
- Retrieves relevant information from Pinecone via RAG
- Decides whether the request is:
  - informational (answer a question), or
  - actionable (send an email)

**Key design choice:**  
The AI Agent **never sends emails directly**.  
Instead, it calls a dedicated execution workflow as a tool.

---

### 3️⃣ Execution Workflow  
**(`send mail pinecone`)**

**Responsibility:**  
Perform deterministic business actions.

**What it does:**
- Receives structured input from the AI Agent
- Uses OpenAI to finalize subject and message text
- Sends an email via Gmail API

**Why it is separate:**  
Email sending is deterministic and sensitive.  
Separating it from AI reasoning improves:
- safety,
- debuggability,
- and control.

---

## Why Three Workflows?

Splitting the system into three workflows enforces **separation of concerns**:

| Layer        | Purpose                         |
|-------------|----------------------------------|
| Ingestion   | Prepare and index data           |
| Reasoning   | Interpret intent & retrieve data |
| Execution   | Perform real-world actions       |

This prevents:
- AI hallucinations from triggering actions
- tight coupling between data, logic, and execution
- fragile monolithic workflows

This pattern mirrors how production AI systems are built.

---

## Technologies Used

- **n8n** – workflow orchestration  
- **OpenAI** – LLMs and embeddings  
- **Pinecone** – vector database for RAG  
- **Google Docs API** – document source  
- **Gmail API** – email automation  

---

## Example Interactions

What is the email of John?

→ AI retrieves the correct address from Pinecone.



Please review this message and send it to John.

→ AI improves the text and triggers the email execution workflow.

---

## Notes

- Credentials and API keys are intentionally excluded from this repository.
- Email sending requires OAuth configuration and is environment-specific.
- The repository focuses on **system design and workflow architecture**, not deployment secrets.

---

## Key Takeaway

This project demonstrates how AI can be safely integrated into real business processes by combining:
- Retrieval-Augmented Generation,
- tool-based AI agents,
- and modular workflow orchestration.

It goes beyond chatbots and shows **AI as an operational system**.
