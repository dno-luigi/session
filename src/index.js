/**
 * Cloudflare AI Chat Assistant
 * 
 * This worker implements an AI-powered chat assistant with the following components:
 * 1. LLM: Llama 3.3 via Workers AI
 * 2. Coordination: Cloudflare Workers
 * 3. User Input: Chat interface via API
 * 4. Memory: Durable Objects for conversation state
 */

export { ChatMemory } from './durable-objects/ChatMemory.js';

export default {
	async fetch(request, env, ctx) {
		const url = new URL(request.url);

		// CORS headers for frontend
		const corsHeaders = {
			'Access-Control-Allow-Origin': '*',
			'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type',
		};

		// Handle CORS preflight
		if (request.method === 'OPTIONS') {
			return new Response(null, { headers: corsHeaders });
		}

		// Route: POST /api/chat - Send a message and get AI response
		if (url.pathname === '/api/chat' && request.method === 'POST') {
			try {
				const { message, sessionId } = await request.json();

				if (!message) {
					return new Response(JSON.stringify({ error: 'Message is required' }), {
						status: 400,
						headers: { ...corsHeaders, 'Content-Type': 'application/json' }
					});
				}

				// Use sessionId or create a new one
				const session = sessionId || crypto.randomUUID();

				// Get Durable Object instance for this session
				const id = env.CHAT_MEMORY.idFromName(session);
				const stub = env.CHAT_MEMORY.get(id);

				// Store user message in memory
				await stub.fetch(new Request('http://internal/add-message', {
					method: 'POST',
					body: JSON.stringify({ role: 'user', content: message })
				}));

				// Get conversation history
				const historyResponse = await stub.fetch(new Request('http://internal/get-history'));
				const history = await historyResponse.json();

				// Prepare messages for AI with context
				const messages = [
					{ role: 'system', content: 'You are a helpful, friendly AI assistant. Provide clear, concise, and accurate responses. Remember the context of the conversation.' },
					...history
				];

				// Call Workers AI with Llama 3.3
				const aiResponse = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
					messages: messages,
					stream: false,
					max_tokens: 512,
					temperature: 0.7
				});

				const assistantMessage = aiResponse.response || 'I apologize, but I could not generate a response.';

				// Store AI response in memory
				await stub.fetch(new Request('http://internal/add-message', {
					method: 'POST',
					body: JSON.stringify({ role: 'assistant', content: assistantMessage })
				}));

				return new Response(JSON.stringify({
					response: assistantMessage,
					sessionId: session
				}), {
					headers: { ...corsHeaders, 'Content-Type': 'application/json' }
				});

			} catch (error) {
				console.error('Chat error:', error);
				return new Response(JSON.stringify({ error: 'Failed to process chat message', details: error.message }), {
					status: 500,
					headers: { ...corsHeaders, 'Content-Type': 'application/json' }
				});
			}
		}

		// Route: GET /api/history/:sessionId - Get conversation history
		if (url.pathname.startsWith('/api/history/') && request.method === 'GET') {
			try {
				const sessionId = url.pathname.split('/').pop();

				const id = env.CHAT_MEMORY.idFromName(sessionId);
				const stub = env.CHAT_MEMORY.get(id);

				const response = await stub.fetch(new Request('http://internal/get-history'));
				const history = await response.json();

				return new Response(JSON.stringify({ history, sessionId }), {
					headers: { ...corsHeaders, 'Content-Type': 'application/json' }
				});

			} catch (error) {
				return new Response(JSON.stringify({ error: 'Failed to retrieve history' }), {
					status: 500,
					headers: { ...corsHeaders, 'Content-Type': 'application/json' }
				});
			}
		}

		// Route: DELETE /api/session/:sessionId - Clear conversation history
		if (url.pathname.startsWith('/api/session/') && request.method === 'DELETE') {
			try {
				const sessionId = url.pathname.split('/').pop();

				const id = env.CHAT_MEMORY.idFromName(sessionId);
				const stub = env.CHAT_MEMORY.get(id);

				await stub.fetch(new Request('http://internal/clear-history', { method: 'DELETE' }));

				return new Response(JSON.stringify({ message: 'Session cleared' }), {
					headers: { ...corsHeaders, 'Content-Type': 'application/json' }
				});

			} catch (error) {
				return new Response(JSON.stringify({ error: 'Failed to clear session' }), {
					status: 500,
					headers: { ...corsHeaders, 'Content-Type': 'application/json' }
				});
			}
		}

		// Route: GET /api/health - Health check
		if (url.pathname === '/api/health') {
			return new Response(JSON.stringify({ status: 'healthy', timestamp: new Date().toISOString() }), {
				headers: { ...corsHeaders, 'Content-Type': 'application/json' }
			});
		}

		// Default response
		return new Response(JSON.stringify({
			message: 'CF AI Chat Assistant API',
			endpoints: {
				'POST /api/chat': 'Send a chat message',
				'GET /api/history/:sessionId': 'Get conversation history',
				'DELETE /api/session/:sessionId': 'Clear conversation',
				'GET /api/health': 'Health check'
			}
		}), {
			headers: { ...corsHeaders, 'Content-Type': 'application/json' }
		});
	}
};

