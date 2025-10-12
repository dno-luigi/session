# CF AI Chat Assistant

An AI chat assistant built on Cloudflare's edge platform using Workers AI (Llama 3.3), Durable Objects for persistent memory, and Cloudflare Pages for the frontend.

## Features

This project implements all required components:

- **LLM**: Llama 3.3 70B Instruct via Workers AI
- **Workflow/Coordination**: Cloudflare Workers with REST API
- **User Input**: Chat interface via Cloudflare Pages
- **Memory/State**: Durable Objects for persistent conversation storage

## Architecture

```
Client (Browser)
    |
    v
Cloudflare Pages (Frontend)
    |
    v (HTTPS)
Cloudflare Workers (Backend API)
    |
    +-- Workers AI (Llama 3.3)
    +-- Durable Objects (Conversation Memory)
    +-- Session Management
```

### Components

**Backend Worker** (`src/index.js`)
- REST API with 4 endpoints
- Session-based conversation tracking
- Integrates with Workers AI
- CORS enabled for frontend

**Durable Object** (`src/durable-objects/ChatMemory.js`)
- Persistent storage for each chat session
- Keeps last 20 messages per session
- Prevents unbounded memory growth

**Frontend** (`public/index.html`)
- Single-page chat interface
- Responsive design (mobile/desktop)
- Session persistence via localStorage
- Real-time message display

## Getting Started

### Prerequisites

- Node.js 16+
- Cloudflare account (free tier works)
- Wrangler CLI (installed via npm)

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/yourusername/cf_ai_chat_assistant.git
cd cf_ai_chat_assistant
npm install
```

### Running Locally

**Option 1: Backend Only**

```bash
npm run dev
```

The API will be available at `http://localhost:8787`

Test with curl:
```bash
curl http://localhost:8787/api/health
```

**Option 2: Full Stack (Backend + Frontend)**

Terminal 1 - Start the backend:
```bash
npm run dev
```

Terminal 2 - Start the frontend:
```bash
npx wrangler pages dev public --port 3000
```

Open your browser to `http://localhost:3000`

## API Documentation

### POST `/api/chat`

Send a message and receive an AI response.

Request:
```json
{
  "message": "What is Cloudflare?",
  "sessionId": "optional-uuid"
}
```

Response:
```json
{
  "response": "Cloudflare is a global network...",
  "sessionId": "uuid-of-session"
}
```

### GET `/api/history/:sessionId`

Retrieve conversation history.

Response:
```json
{
  "history": [
    { "role": "user", "content": "Hello" },
    { "role": "assistant", "content": "Hi there!" }
  ],
  "sessionId": "uuid-of-session"
}
```

### DELETE `/api/session/:sessionId`

Clear conversation history.

Response:
```json
{
  "message": "Session cleared"
}
```

### GET `/api/health`

Health check endpoint.

Response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Deployment

### Deploy Backend

```bash
npm run deploy
```

Your Worker will be available at:
`https://cf-ai-chat-assistant.YOUR_SUBDOMAIN.workers.dev`

### Deploy Frontend

**Via Wrangler:**
```bash
npm run pages:deploy
```

**Via Cloudflare Dashboard:**
1. Go to Pages in the Cloudflare Dashboard
2. Create a new project
3. Connect your GitHub repository
4. Set build output directory to `public`
5. Deploy

Your frontend will be available at:
`https://cf-ai-chat-assistant.pages.dev`

## Project Structure

```
cf_ai_chat_assistant/
├── src/
│   ├── index.js                    # Main Worker (API)
│   └── durable-objects/
│       └── ChatMemory.js           # Durable Object for memory
├── public/
│   └── index.html                  # Frontend chat UI
├── wrangler.toml                   # Cloudflare configuration
├── package.json                    # Dependencies
├── README.md                       # This file
└── PROMPTS.md                      # AI prompts used
```

## Technical Details

### Memory Management

The ChatMemory Durable Object keeps the last 20 messages per session. This prevents token limit issues while maintaining enough context for coherent conversations.

### Session Isolation

Each session gets its own Durable Object instance, providing complete isolation between different users or conversation threads.

### Context Awareness

The full conversation history is sent to the AI with each request, allowing it to reference previous messages and maintain context.

### Error Handling

Both frontend and backend include error handling:
- API errors return appropriate status codes
- Frontend displays user-friendly error messages
- Durable Object operations are wrapped in try-catch blocks

## Testing

### Manual Testing

1. Start the development servers (see Running Locally)
2. Open the chat interface
3. Send a message: "My name is John"
4. Send another message: "What's my name?"
5. Verify the AI remembers your name
6. Refresh the page and verify messages persist
7. Test "Clear Chat" and "New Session" buttons

### API Testing

```bash
# Health check
curl http://localhost:8787/api/health

# Send a message
curl -X POST http://localhost:8787/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Hello"}'

# Get history (use sessionId from previous response)
curl http://localhost:8787/api/history/YOUR_SESSION_ID
```

## Configuration

### wrangler.toml

The configuration file defines:
- Workers AI binding
- Durable Objects binding
- Migrations for Durable Objects

No environment variables are required for basic functionality.

### Frontend API URL

The frontend automatically detects the environment:
- Local development: `http://localhost:8787`
- Production: Uses the same origin as the page

## Troubleshooting

**Issue**: "wrangler: command not found"  
**Solution**: Run `npm install` to install dependencies

**Issue**: Worker fails to start  
**Solution**: Check wrangler.toml syntax and ensure AI binding is configured

**Issue**: Messages don't persist  
**Solution**: Check browser console for localStorage errors

**Issue**: CORS errors  
**Solution**: Verify CORS headers are set in Worker responses

**Issue**: "Can't redefine existing key" in wrangler.toml  
**Solution**: Remove duplicate durable_objects sections (already fixed)

## Performance

- **Cold Start**: <100ms (Workers)
- **API Response**: 2-5s (includes AI inference)
- **Edge Locations**: 300+ worldwide (Cloudflare's network)
- **Pricing**: Pay only for CPU time, not wall time

## Security

- Sessions are isolated per Durable Object
- CORS is enabled (configure for production)
- No authentication (add for production use)
- Conversations stored only in Durable Objects

## Future Improvements

- Streaming responses for better UX
- WebSocket support for real-time chat
- User authentication
- Multiple AI model options
- Voice input/output
- Export conversation history
- Rate limiting

## Resources

- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [Workers AI](https://developers.cloudflare.com/workers-ai/)
- [Durable Objects](https://developers.cloudflare.com/durable-objects/)
- [Cloudflare Pages](https://developers.cloudflare.com/pages/)

## License

MIT License
