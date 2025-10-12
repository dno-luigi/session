/**
 * ChatMemory Durable Object
 * 
 * Provides persistent conversation state/memory for chat sessions.
 * Each session has its own Durable Object instance that maintains
 * the conversation history across multiple requests.
 */

export class ChatMemory {
	constructor(state, env) {
		this.state = state;
		this.env = env;
		this.messages = [];
	}

	async fetch(request) {
		const url = new URL(request.url);

		// Initialize messages from storage on first request
		if (this.messages.length === 0) {
			const stored = await this.state.storage.get('messages');
			this.messages = stored || [];
		}

		// Add a new message to history
		if (url.pathname === '/add-message' && request.method === 'POST') {
			try {
				const message = await request.json();
				
				// Add timestamp to message
				const messageWithTimestamp = {
					...message,
					timestamp: new Date().toISOString()
				};
				
				this.messages.push(messageWithTimestamp);

				// Keep only last 20 messages to prevent unbounded growth
				if (this.messages.length > 20) {
					this.messages = this.messages.slice(-20);
				}

				// Persist to storage
				await this.state.storage.put('messages', this.messages);

				return new Response(JSON.stringify({ success: true }), {
					headers: { 'Content-Type': 'application/json' }
				});
			} catch (error) {
				return new Response(JSON.stringify({ error: error.message }), {
					status: 500,
					headers: { 'Content-Type': 'application/json' }
				});
			}
		}

		// Get conversation history
		if (url.pathname === '/get-history' && request.method === 'GET') {
			// Return messages without timestamps for AI context
			const messagesForAI = this.messages.map(({ role, content }) => ({
				role,
				content
			}));

			return new Response(JSON.stringify(messagesForAI), {
				headers: { 'Content-Type': 'application/json' }
			});
		}

		// Clear conversation history
		if (url.pathname === '/clear-history' && request.method === 'DELETE') {
			this.messages = [];
			await this.state.storage.delete('messages');

			return new Response(JSON.stringify({ success: true }), {
				headers: { 'Content-Type': 'application/json' }
			});
		}

		// Get full history with metadata
		if (url.pathname === '/get-full-history' && request.method === 'GET') {
			return new Response(JSON.stringify(this.messages), {
				headers: { 'Content-Type': 'application/json' }
			});
		}

		return new Response('Not found', { status: 404 });
	}
}

