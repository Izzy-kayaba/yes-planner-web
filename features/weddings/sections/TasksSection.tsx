"use client";
// Purpose: implements features/weddings/sections/TasksSection.tsx for the Yes Planner web application.

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EntityDialog, type EntityFormValue } from "@/components/forms/EntityDialog";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { SearchField } from "@/components/forms/SearchField";
import { StatusPill } from "@/components/ui/StatusPill";
import { Pagination } from "@/components/ui/Pagination";
import { WorkspaceLoadNotice } from "@/components/ui/WorkspaceLoadNotice";
import { useWorkspaceCollection } from "@/hooks/useWorkspaceCollection";
import { tasks as taskSeed } from "@/lib/demo-data";
import type { WeddingTask } from "@/types";
import { useConfirmation } from "@/hooks/useConfirmation";
import { YesSelect } from "@/components/ui/YesSelect";
import { formatDisplayDate } from "@/lib/date-time";

const fields = [
  { name: "title", label: "Task", required: true },
  { name: "category", label: "Task type", required: true },
  { name: "due", label: "Due date", type: "date" as const, required: true },
  { name: "assignee", label: "Assignee" },
  {
    name: "priority",
    label: "Priority",
    type: "select" as const,
    options: ["High", "Medium", "Low"],
  },
];

export function TasksSection() {
  const { language, text } = useLanguage();
  const { items, create, update, remove, page, setPage, pagination, loading, error, retry } =
    useWorkspaceCollection<WeddingTask>("tasks", taskSeed);
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<WeddingTask | null>(null);
  const [open, setOpen] = useState(false);
  const confirmation = useConfirmation();
  const shown = items.filter(
    (task) =>
      (filter === "All" || task.priority === filter) &&
      `${task.title} ${task.category} ${task.assignee}`.toLowerCase().includes(query.toLowerCase()),
  );

  const ready = !loading && !error;

  async function save(values: Record<string, EntityFormValue>) {
    if (!ready) throw new Error(text("Try again"));
    const input = {
      ...(values as unknown as Omit<WeddingTask, "id" | "complete">),
      assignee: String(values.assignee ?? ""),
      priority: (values.priority || "Medium") as WeddingTask["priority"],
      complete: editing?.complete ?? false,
    };
    if (editing) await update({ ...input, id: editing.id });
    else await create(input);
  }

  return (
    <section className="panel table-panel">
      <WorkspaceLoadNotice loading={loading} error={error} onRetry={retry} />
      <div className="table-toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="Search tasks" />
        <div>
          <YesSelect
            ariaLabel={text("Filter tasks by priority")}
            className="guest-status-filter"
            options={["All", "High", "Medium", "Low"].map((item) => ({
              value: item,
              label: text(item),
            }))}
            value={filter}
            onChange={setFilter}
          />
          <button
            className="button button-primary"
            disabled={!ready}
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus size={15} /> {text("Add task")}
          </button>
        </div>
      </div>
      <div className="table-scroll workspace-table-scroll">
        <div
          className="task-list"
          data-print-list
          data-print-title={text("Planning task checklist")}
          data-print-headers={JSON.stringify([
            text("Done"),
            text("Task"),
            text("Priority"),
            text("Category"),
            text("Due date"),
          ])}
        >
          <div className="table-head task-table-head workspace-table-head">
            <span className="task-column-heading">{text("Task")}</span>
            <span>{text("Status")}</span>
            <span>{text("Priority")}</span>
            <span>{text("Due date")}</span>
            <span className="sr-only">{text("Actions")}</span>
          </div>
          {ready && shown.map((task) => (
            <div
              className={`task-row workspace-table-row ${task.complete ? "complete" : ""}`}
              data-print-row
              data-print-values={JSON.stringify([
                task.complete ? "checked" : "",
                text(task.title),
                text(task.priority),
                text(task.category),
                text(formatDisplayDate(task.due, language)),
              ])}
              key={task.id}
            >
              <span className="task-copy">
                <strong>{text(task.title)}</strong>
                <small>
                  {text(task.category)}
                </small>
              </span>
              <button
                className="check-box"
                aria-label={`${text("Mark")} ${text(task.title)} ${text(task.complete ? "open" : "complete")}`}
                onClick={() => void update({ ...task, complete: !task.complete })}
              >
                {task.complete ? "✓" : ""}
              </button>
              <StatusPill
                tone={
                  task.priority === "High"
                    ? "rose"
                    : task.priority === "Medium"
                      ? "gold"
                      : "neutral"
                }
              >
                {task.priority}
              </StatusPill>
              <span className="task-due">{text(formatDisplayDate(task.due, language))}</span>
              <span className="flex gap-1">
                <button
                  className="icon-button"
                  onClick={() => {
                    setEditing(task);
                    setOpen(true);
                  }}
                  aria-label={`${text("Edit")} ${text(task.title)}`}
                >
                  <Pencil size={14} />
                </button>
                <button
                  className="icon-button icon-button-blush"
                  onClick={() =>
                    void confirmation
                      .confirm({
                        description: `${text("Delete")} ${text(task.title)}?`,
                        confirmLabel: "Delete",
                      })
                      .then((confirmed) => {
                        if (confirmed) void remove(task.id);
                      })
                  }
                  aria-label={`${text("Delete")} ${text(task.title)}`}
                >
                  <Trash2 size={14} />
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="table-footer task-table-footer">
        <span>
          {ready ? <>{text("Showing")} {shown.length} {text("of")} {pagination.totalItems} {text("tasks")}</> : "—"}
        </span>
      </div>
      {ready && <Pagination
        page={page}
        pageSize={pagination.pageSize}
        total={pagination.totalItems}
        onChange={setPage}
      />}
      <EntityDialog
        open={open && ready}
        title={editing ? "Edit task" : "Add task"}
        fields={fields}
        initialValues={editing ?? { priority: "Medium" }}
        onClose={() => setOpen(false)}
        onSave={save}
      />
      {confirmation.dialog}
    </section>
  );
}
