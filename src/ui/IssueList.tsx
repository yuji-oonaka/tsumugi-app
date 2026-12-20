import type { ValidationIssue } from "../domain/validateFamilyData";

/** 事前検査で見つかった問題の一覧 */
export function IssueList({ issues }: { issues: ValidationIssue[] }) {
  return (
    <ul className="issue-list">
      {issues.map((issue, i) => (
        <li key={i}>
          <strong>{issue.message}</strong>
          {issue.path && (
            <span className="hint">
              場所: {issue.path}
              {issue.id && `（ID: ${issue.id}）`}
            </span>
          )}
          <span>{issue.fix}</span>
        </li>
      ))}
    </ul>
  );
}
