import type { AiRun, AiStep, Turn } from '@/api/ai/contracts';
import { createClientId } from '@/utils';
import { departmentsStore, usersStore, buildMockDepartmentTree } from '../identity/state';

// AI modified: the demo proposes calls only. Real mock business handlers still validate and perform them.
export function demoTurn(run: AiRun, turn: Turn) {
  const calls: AiStep[] = [];
  const english = turn.language === 'en-US';
  function call(name: string, args: Record<string, unknown>) {
    const tool = turn.tools.find((tool) => tool.name === name);
    if (tool)
      calls.push({
        callId: createClientId(),
        toolName: name,
        arguments: args,
        risk: tool.risk,
        status: 'pending',
      });
  }
  const goal = run.goal;
  const previous = run.steps.at(-1);
  const reference = goal.match(/#([\da-f-]{36})/i)?.[1];
  const target =
    departmentsStore.find((dept) => goal.includes(dept.name)) ??
    departmentsStore.find(
      (dept) => dept.id === (/产品|product/i.test(goal) ? 'dept-product' : 'dept-eng'),
    )!;
  const member = usersStore.find(
    (user) =>
      goal.includes(user.displayName) ||
      goal.includes(user.username) ||
      (/Lin Wei/i.test(goal) && user.username === 'lin.wei'),
  );
  const revision =
    previous?.status === 'rejected' ? String(previous.resultSummary?.reason ?? '') : '';
  let text = '';
  if (previous?.status === 'failed') text = english ? 'Tool failed.' : '未能完成操作，请检查权限。';
  else if (previous?.status === 'rejected' && !revision)
    text = english ? 'Cancelled. No changes made.' : '已拒绝，未执行变更。';
  else if (!previous && reference) call('ai_get_run', { runId: reference });
  else if (!reference && /历史|上次|以前|last time/i.test(goal)) {
    if (!previous) call('ai_search_history', { limit: 5 });
    else {
      const tasks = previous.resultSummary?.payload;
      text =
        Array.isArray(tasks) && tasks.length
          ? tasks.map((task: { title: string }) => '- ' + task.title).join('\n')
          : english
            ? 'No earlier tasks.'
            : '还没有历史任务。';
    }
  } else if (/调到|调动|转到|通知|move|transfer/i.test(goal)) {
    if (run.mode === 'read')
      text = english
        ? 'Switch to Execute to make changes.'
        : '只读模式不会写入，请切换到执行模式。';
    else if (!member?.enabled)
      text = english ? 'Please name an active member.' : '请指定已启用的成员，例如林微。';
    else if (!run.steps.some((step) => step.toolName === 'gvueter_list_departments')) {
      call('gvueter_list_departments', {});
      call('gvueter_list_users', { keyword: member.username });
    } else if (previous?.risk !== 'write' || revision) {
      if (!/只发|仅发/.test(revision))
        call('departments_transfer_members', {
          userIds: [member.id],
          targetDepartmentId: target.id,
        });
      if (!/不发|不要通知|不用通知/.test(revision) && /通知|notify/i.test(goal))
        call('announcements_publish', {
          title: english ? 'Department change' : '部门调整通知',
          content:
            revision ||
            (english
              ? 'Your new department is Engineering.'
              : member.displayName + '，你的新部门为' + target.name + '。'),
          targetScope: 'users',
          targetIds: [member.id],
        });
      if (calls.length === 2) {
        text = english
          ? 'Review the details below. Once you confirm, I’ll transfer the member and then send the notice.'
          : '请核对下面的调动信息和通知内容。确认后，我会先调动成员，再发送通知。';
      }
    } else text = english ? 'Confirmed steps completed.' : '已完成确认的操作。';
  } else if (/部门|研发|中心|engineering|人数/i.test(goal)) {
    if (!previous) call('gvueter_list_departments', {});
    else {
      const tree = previous.resultSummary?.payload as
        | ReturnType<typeof buildMockDepartmentTree>
        | undefined;
      const rows = [...(tree ?? [])];
      for (const dept of rows) rows.push(...dept.children);
      const department = rows.find((dept) => dept.id === target.id);
      if (!department)
        text = english ? 'No matching department is visible.' : '没有查到可见的匹配部门。';
      else {
        const { name, userCount, leaderName, description } = department;
        text = english
          ? (department.id === 'dept-eng' ? 'Engineering' : name) +
            ' has **' +
            userCount +
            (userCount === 1 ? '** direct member.' : '** direct members.')
          : name + '目前有 **' + userCount + '** 人。';
        if (leaderName)
          text += english
            ? ' The team lead is ' + leaderName + '.'
            : '部门负责人是' + leaderName + '。';
        if (description)
          text += '\n\n' + (english ? 'Team focus' : '主要职责') + ' · ' + description;
      }
    }
  } else if (/打开|open /i.test(goal) && !previous)
    call('gvueter_navigate_to_page', { name: /用户|user/i.test(goal) ? 'users' : 'departments' });
  else
    text = english
      ? 'Try asking about Engineering, transferring Lin Wei or reviewing earlier tasks.'
      : '可以试试查询研发中心人数、调动林微并发通知，或查看上次的任务。';
  return {
    calls,
    text: text || (!calls.length ? (english ? 'Tool unavailable.' : '当前账号没有可用工具。') : ''),
  };
}
