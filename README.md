# AI Automation Assistant

An n8n-based AI automation system that combines OpenAI agents, Pinecone vector search, Google Docs ingestion, and Gmail execution workflows.

This project demonstrates how an AI assistant can move beyond simple chat responses and become an operational system: it can retrieve information from an internal knowledge source, reason over a user request, and call a separate workflow to perform an action such as sending an email.

## Workflow Showcase

The system is split into three independent but connected workflows:

| Workflow | File | Responsibility |
| --- | --- | --- |
| Mail Agent Pinecone | `mail agent pinecone.json` | Main conversational AI layer that answers questions and decides when to call the email-sending workflow. |
| Mail to Pinecone | `mail to pinecone.json` | Document ingestion pipeline that loads a Google Docs document into Pinecone using OpenAI embeddings. |
| Send Mail Pinecone | `send mail pinecone.json` | Execution workflow that receives structured input and sends email through Gmail. |

## What The Entire Workflow Does

This project works as a document-aware email assistant. It takes information stored in a Google Docs document, turns that information into searchable vector embeddings, lets a user ask questions through a chat interface, and can trigger a separate email workflow when the user asks it to send a message.

The complete flow is:

1. A Google Docs document contains useful information, such as names, email addresses, notes, or contact context.
2. The `mail to pinecone` workflow loads that document.
3. The document is split into smaller text chunks.
4. OpenAI embeddings convert those chunks into vector representations.
5. Pinecone stores the vectors so they can be searched semantically.
6. A user opens the n8n chat interface and asks a question or gives an instruction.
7. The `mail agent pinecone` workflow receives the message.
8. The AI Agent decides whether the user is asking for information or asking for an action.
9. If the user asks a question, the agent searches Pinecone and answers from the document context.
10. If the user asks to send an email, the agent calls the `send mail pinecone` workflow.
11. The `send mail pinecone` workflow prepares the email content and sends it through Gmail.

In simple terms: the system turns a document into an AI-accessible knowledge base, then lets an AI assistant use that knowledge to answer questions or perform a controlled email action.

## End-to-End Example

Example source document:

```text
John Smith - john@example.com - Interested in the n8n automation course.
Maya Patel - maya@example.com - Asked for a follow-up about AI workflow setup.
```

Example user request:

```text
Write a polite follow-up email to Maya about the AI workflow setup and send it.
```

What happens inside the system:

1. The agent receives the request through the chat trigger.
2. It searches Pinecone for information about Maya.
3. Pinecone returns the relevant document chunk with Maya's email and context.
4. The AI Agent identifies that this is not only a question, but an email-sending task.
5. The agent calls the `send mail pinecone` workflow as a tool.
6. The execution workflow generates a subject and message.
7. Gmail sends the email.

This shows the main purpose of the project: combining retrieval, reasoning, and action in one modular AI automation system.

## 1. Mail Agent Pinecone

![Mail Agent Pinecone](docs/images/mail-agent-pinecone.png)

### Objective

Create a chat-based AI assistant that can answer questions from a Pinecone vector store and call a separate workflow when the user asks it to send an email.

### What It Does

- Receives a chat message through the n8n chat trigger.
- Uses an OpenAI-powered AI Agent to interpret the request.
- Retrieves relevant information from Pinecone through a vector-store tool.
- Uses OpenAI embeddings to search document chunks semantically.
- Calls the `send mail pinecone` workflow as a tool when an email action is needed.
- Keeps reasoning and action execution separated.

### How It Was Built

The workflow begins with the n8n chat trigger, which creates a simple interface for testing user requests. The incoming chat message is passed to an AI Agent connected to an OpenAI Chat Model.

The agent has two major tools:

- A vector-store question-answering tool connected to Pinecone.
- A workflow tool that calls the `send mail pinecone` workflow.

The Pinecone tool allows the agent to answer questions using document-grounded retrieval instead of relying only on model memory. The workflow tool allows the agent to trigger a controlled email-sending process without directly mixing retrieval logic and Gmail execution in the same workflow.

This design demonstrates a practical agentic pattern: the AI layer reasons about intent, retrieves relevant knowledge, and delegates sensitive actions to a dedicated execution workflow.

### Main Nodes

- When chat message received
- AI Agent
- OpenAI Chat Model
- Answer questions with a vector store
- Pinecone Vector Store
- Embeddings OpenAI
- OpenAI Chat Model1
- Call `send mail pinecone`

### Technical Concepts Demonstrated

- Agentic workflow design
- Retrieval-Augmented Generation (RAG)
- Pinecone vector search
- OpenAI chat models
- OpenAI embeddings
- Tool calling
- Workflow-as-tool orchestration
- Separation of reasoning and execution

## 2. Mail to Pinecone

![Mail to Pinecone](docs/images/mail-to-pinecone.png)

### Objective

Create a document ingestion pipeline that converts a Google Docs document into searchable vector embeddings stored in Pinecone.

### What It Does

- Manually starts the ingestion workflow.
- Fetches a Google Docs document.
- Loads the document text through a default data loader.
- Splits the document into smaller chunks using a recursive character text splitter.
- Generates embeddings with OpenAI.
- Inserts the embedded chunks into Pinecone.

### How It Was Built

The workflow starts with a manual trigger so the ingestion process can be run intentionally when the source document changes. A Google Docs node retrieves the document content.

The document is then passed into a default data loader and split with a recursive character text splitter. This chunking step is important because vector databases work best when long documents are broken into focused, semantically meaningful pieces.

OpenAI embeddings convert each text chunk into a vector representation. The Pinecone Vector Store node stores those vectors in the configured Pinecone index. Once the document is indexed, the main mail agent can query it through semantic search.

This workflow separates knowledge preparation from runtime conversation. That makes the system easier to debug and avoids re-indexing documents every time a user sends a chat message.

### Main Nodes

- When clicking `Execute workflow`
- Get a document
- Pinecone Vector Store
- Embeddings OpenAI
- Default Data Loader
- Recursive Character Text Splitter

### Technical Concepts Demonstrated

- Document ingestion
- Google Docs API integration
- Text chunking
- Recursive character splitting
- OpenAI embeddings
- Pinecone vector indexing
- RAG data preparation
- Separation of ingestion and runtime inference

## 3. Send Mail Pinecone

![Send Mail Pinecone](docs/images/send-mail-pinecone.png)

### Objective

Create a dedicated execution workflow that sends email through Gmail when called by the main AI agent.

### What It Does

- Receives a request from another workflow.
- Uses an AI Agent to prepare or refine the email request.
- Uses an OpenAI Chat Model for message generation.
- Sends the final email through Gmail.

### How It Was Built

This workflow starts with the "When Executed by Another Workflow" trigger. That makes it callable from the main mail agent as a tool.

The input from the parent workflow is passed into an AI Agent. The agent uses an OpenAI Chat Model to interpret the request and prepare the email content. The Gmail tool then sends the message.

Keeping this workflow separate is an important design choice. Sending email is an external action, so it should be isolated from the main reasoning workflow. This makes the system easier to test, debug, and control.

### Main Nodes

- When Executed by Another Workflow
- AI Agent
- OpenAI Chat Model
- Send a message in Gmail

### Technical Concepts Demonstrated

- Workflow-to-workflow execution
- Tool-based action delegation
- Gmail API integration
- AI-assisted message composition
- Deterministic execution layer
- Safer separation of action logic

## System Architecture

```text
Google Docs knowledge source
      |
      v
Mail to Pinecone ingestion workflow
      |
      v
OpenAI embeddings
      |
      v
Pinecone vector store
      |
      v
Mail Agent Pinecone workflow
      |
      |-- answers questions using vector search
      |
      |-- calls Send Mail Pinecone when email action is needed
              |
              v
          Gmail API
```

## Why The System Uses Three Workflows

The assistant is intentionally split into three workflows to keep responsibilities clear.

| Layer | Workflow | Purpose |
| --- | --- | --- |
| Ingestion | `mail to pinecone` | Prepares and indexes source documents. |
| Reasoning | `mail agent pinecone` | Interprets user intent and retrieves relevant knowledge. |
| Execution | `send mail pinecone` | Performs the external action of sending email. |

This separation improves:

- Maintainability
- Debuggability
- Safety around email sending
- Reusability of the Pinecone knowledge base
- Reusability of the send-email workflow
- Clear boundaries between AI reasoning and deterministic actions

## Technical Implementation Notes

### Retrieval-Augmented Generation

The system uses Pinecone as the vector database and OpenAI embeddings to represent document chunks semantically. The main agent can query the vector store to answer questions grounded in the ingested Google Docs content.

### Tool Calling

The main AI Agent has access to tools. One tool answers questions with the vector store. Another tool calls the email execution workflow. This lets the agent choose between answering a question and performing an action.

### Workflow Orchestration

n8n coordinates the entire system. Each workflow has a clear boundary:

- Data ingestion is manual and controlled.
- Chat interaction is handled by the main agent.
- Email sending is delegated to a callable sub-workflow.

### Email Execution

The Gmail action is kept in a separate workflow because sending an email is a real-world side effect. This makes the automation easier to review and safer to extend.

### Credentials

Credentials are managed inside n8n and are not included in this repository. The JSON exports contain workflow structure only and require credentials to be reconnected after import.

## Required Services

| Service | Purpose |
| --- | --- |
| n8n | Workflow orchestration and AI agent wiring |
| OpenAI | Chat model reasoning and embeddings |
| Pinecone | Vector database for semantic search |
| Google Docs API | Source document retrieval |
| Gmail API | Email sending |

## Import Instructions

Import the workflows into n8n:

```text
n8n UI -> Workflows -> Import from File
```

Recommended import order:

1. `mail to pinecone.json`
2. `send mail pinecone.json`
3. `mail agent pinecone.json`

After importing:

1. Reconnect OpenAI credentials.
2. Reconnect Pinecone credentials.
3. Reconnect Google Docs credentials.
4. Reconnect Gmail credentials.
5. Confirm that the `mail agent pinecone` workflow tool points to the imported `send mail pinecone` workflow.
6. Run `mail to pinecone` once to populate Pinecone before testing the chat agent.

## Use Case Examples

### Use Case 1: Find A Contact From Internal Notes

User prompt:

```text
What is the email address for John?
```

System behavior:

- The chat workflow receives the question.
- The AI Agent searches Pinecone.
- Pinecone returns the document chunk containing John's contact information.
- The assistant answers with the relevant email address.

Value:

- Reduces manual searching through documents.
- Gives quick access to information stored in internal notes.
- Demonstrates document-grounded question answering.

### Use Case 2: Send A Follow-Up Email Using Retrieved Context

User prompt:

```text
Write a polite follow-up email to John and send it.
```

System behavior:

- The AI Agent identifies the request as an action.
- It searches Pinecone for John's email address or context.
- It calls the `send mail pinecone` workflow.
- The email workflow prepares the subject and message.
- Gmail sends the email.

Value:

- Combines retrieval with real workflow execution.
- Reduces repetitive email drafting.
- Keeps email sending isolated in a separate execution workflow.

### Use Case 3: Ask A Question Before Taking Action

User prompt:

```text
What do we know about Maya, and should I send a follow-up?
```

System behavior:

- The agent searches Pinecone for Maya.
- It summarizes the available context.
- It can suggest a follow-up message, but the sending action can remain separate and explicit.

Value:

- Supports human-in-the-loop decision making.
- Helps review context before sending communication.
- Reduces the chance of sending an email based on incomplete information.

### Use Case 4: Update The Knowledge Base

User action:

```text
Add new contact notes to the Google Docs source and rerun the ingestion workflow.
```

System behavior:

- The `mail to pinecone` workflow fetches the updated document.
- It splits the new content into chunks.
- OpenAI embeddings are generated.
- Pinecone is updated with the searchable document content.

Value:

- Keeps the AI assistant aligned with updated source material.
- Separates knowledge updates from live chat interactions.
- Makes the system easier to maintain.

## Skills Demonstrated

- AI Agents
- Retrieval-Augmented Generation
- OpenAI Chat Models
- OpenAI Embeddings
- Pinecone Vector Search
- n8n Workflow Automation
- Tool Calling
- Workflow-as-Tool Design
- Gmail API Automation
- Google Docs API Integration
- Modular System Architecture
- Separation of Reasoning and Execution

## Security Notes

- API keys and OAuth credentials are not stored in this repository.
- Gmail sending should be tested with a safe account before use with real contacts.
- The email execution workflow should be reviewed before publishing or enabling automatic sends.
- The Pinecone index should not contain sensitive data unless the deployment is configured appropriately.
- Workflow tools should be named clearly so the AI Agent calls the correct action.

## Project Status

This repository contains the exported workflow definitions and screenshots for a working n8n AI automation assistant architecture. It demonstrates how an AI agent can use RAG for document-grounded answers and call a separate workflow to perform a controlled business action.

Future improvements:

- Add a sample anonymized source document.
- Add example input/output test cases.
- Add deployment notes for self-hosted n8n.
- Add guardrails before sending email automatically.
- Add structured input validation for the email execution workflow.
