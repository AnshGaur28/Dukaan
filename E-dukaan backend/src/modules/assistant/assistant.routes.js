const { Router } = require('express');
const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const env = require('../../config/env');
const ApiError = require('../../lib/apiError');
const { readPass } = require('./pass');
const { tools } = require('./tools');

const router = Router();

/** The tools for one request. Who is asking comes from the pass, never from the assistant. */
const createServer = (shopper, log) => {
  const server = new McpServer({ name: 'dukaan', version: '1.0.0' });
  for (const [name, { run, ...settings }] of Object.entries(tools)) {
    server.registerTool(name, settings, async (input) => {
      try {
        return { content: [{ type: 'text', text: JSON.stringify(await run(input, shopper)) }] };
      } catch (error) {
        const isExpected = error instanceof ApiError;
        if (!isExpected) log.error({ err: error, tool: name }, 'Assistant tool failed');
        return { isError: true, content: [{ type: 'text', text: isExpected ? error.message : 'Something went wrong in the shop' }] };
      }
    });
  }
  return server;
};

// The Model Context Protocol, without sessions: each request stands alone.
router.post('/', async (req, res) => {
  if (!env.chatEnabled) throw ApiError.notFound('Assistant');
  const server = createServer(await readPass(req.get('authorization')), req.log);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on('close', () => server.close());
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

module.exports = router;
