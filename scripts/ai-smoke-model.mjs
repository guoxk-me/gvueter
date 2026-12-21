import { createServer } from 'node:http';

// AI modified: only the model is simulated. Both write calls must use IDs from the real read results.
export async function startSmokeModel() {
  const model = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += String(chunk);
    const { messages, response_format: responseFormat } = JSON.parse(body);
    if (responseFormat) {
      response.setHeader('Content-Type', 'application/json');
      response.end(
        JSON.stringify({
          choices: [
            {
              index: 0,
              finish_reason: 'stop',
              message: {
                role: 'assistant',
                content: JSON.stringify({
                  title: '调动成员',
                  summary: '已通知测试成员',
                  tags: ['调动'],
                }),
              },
            },
          ],
        }),
      );
      return;
    }
    const replies = messages
      .filter((message) => message.role === 'tool')
      .map((message) => JSON.parse(message.content));
    if (
      replies.some((reply) => reply.status !== 'succeeded') ||
      body.includes('private-fixture@example.com')
    ) {
      response.writeHead(400).end();
      return;
    }
    // AI modified: hold a real stream open while the browser reloads or explicitly stops.
    if (messages.at(-1)?.content === '测试中断恢复') {
      if (
        replies.length ||
        !messages.some((message) => message.content === '调动和通知都已完成。')
      ) {
        response.writeHead(400).end();
        return;
      }
      response.setHeader('Content-Type', 'text/event-stream');
      // AI modified: OpenAI validates the choice index even on a partial stream.
      response.write(
        'data: {"choices":[{"index":0,"delta":{"content":"等待中断测试"},"finish_reason":null}]}\n\n',
      );
      const timeout = setTimeout(() => response.end(), 15000);
      response.once('close', () => clearTimeout(timeout));
      return;
    }
    const calls = [];
    function call(name, args) {
      calls.push({
        id: 'call_' + name,
        index: calls.length,
        type: 'function',
        function: { name, arguments: JSON.stringify(args) },
      });
    }
    if (!replies.length) {
      call('gvueter_list_users', { keyword: 'ai.smoke' });
      call('gvueter_list_departments', {});
    } else if (replies.length === 2) {
      const userId = replies[0].output.payload.records[0].id;
      const targetDepartmentId = replies[1].output.payload[0].id;
      call('departments_transfer_members', { userIds: [userId], targetDepartmentId });
      call('announcements_publish', {
        title: '测试成员调动通知',
        content: '欢迎加入测试部门',
        targetIds: [userId],
        targetScope: 'users',
      });
    }
    const delta = calls.length ? { tool_calls: calls } : { content: '调动和通知都已完成。' };
    const frame = {
      choices: [{ index: 0, delta, finish_reason: calls.length ? 'tool_calls' : 'stop' }],
      usage: { prompt_tokens: 50, completion_tokens: 20 },
    };
    response.setHeader('Content-Type', 'text/event-stream');
    response.end('data: ' + JSON.stringify(frame) + '\n\ndata: [DONE]\n\n');
  });
  await new Promise((resolve, reject) =>
    model.once('error', reject).listen(0, '127.0.0.1', resolve),
  );
  return model;
}
