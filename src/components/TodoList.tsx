import { useRef, useState, type FormEvent } from "react";
import {
    ArrowDown, ArrowUp, Check, Ellipsis, Pencil, Plus, Star, Trash2, Undo2, X,
} from "lucide-react";
import { useAppStore, MAX_TASKS } from "@/store/useAppStore";
import type { Task } from "@/types";

const TITLE_LIMIT = 36;

export function TodoList() {
    const tasks = useAppStore((s) => s.tasks);
    const add = useAppStore((s) => s.addTask);
    const complete = useAppStore((s) => s.toggleTaskDone);
    const favorite = useAppStore((s) => s.toggleTaskFavorite);
    const rename = useAppStore((s) => s.renameTask);
    const remove = useAppStore((s) => s.deleteTask);
    const restore = useAppStore((s) => s.restoreTask);
    const move = useAppStore((s) => s.moveTask);
    const [draft, setDraft] = useState("");
    const [editing, setEditing] = useState<string | null>(null);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [dragging, setDragging] = useState<string | null>(null);
    const [deleted, setDeleted] = useState<{ task: Task; index: number } | null>(null);
    const [message, setMessage] = useState("");
    const input = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const undo = useRef<HTMLButtonElement>(null);

    const completed = tasks.filter((task) => task.done);
    const full = tasks.length >= MAX_TASKS;
    const locked = full && !completed.length;

    function submit(e: FormEvent) {
        e.preventDefault();
        if (!draft.trim() || locked) return;
        add(draft);
        setMessage(`Added ${draft.trim()}`);
        setDraft("");
        setExpanded(null);
        if (tasks.length + 1 >= MAX_TASKS) setDeleted(null);
        if (list.current) list.current.scrollTop = 0;
        requestAnimationFrame(() => {
            if (input.current?.disabled) list.current?.querySelector("button")?.focus();
            else input.current?.focus();
        });
    }

    function focusActions(id: string) {
        requestAnimationFrame(() => {
            const button = document.getElementById(`actions-${id}`);
            button?.focus();
            button?.closest("li")?.scrollIntoView({ block: "nearest" });
        });
    }

    function reorder(task: Task, position: number) {
        move(task.id, position);
        setMessage(`${task.title} moved to position ${position + 1}`);
        focusActions(task.id);
    }

    function edit(task: Task) {
        setExpanded(null);
        setEditing(task.id);
    }

    return (
        <section className="tasks" aria-labelledby="tasks-heading" data-no-drag>
            <header>
                <h2 id="tasks-heading">Tasks</h2>
                {deleted ? (
                    <button className="undo" ref={undo} title={`Restore ${deleted.task.title}`}
                        onClick={() => {
                            restore(deleted.task, deleted.index);
                            setMessage(`Restored ${deleted.task.title}`);
                            focusActions(deleted.task.id);
                            setDeleted(null);
                        }}>
                        <Undo2 /> Undo delete
                    </button>
                ) : (
                    <span className="task-count">
                        {completed.length > 0 && `${completed.length} done · `}
                        {tasks.length}/{MAX_TASKS}
                    </span>
                )}
            </header>
            <span className="sr-only" role="status">{message}</span>
            <form onSubmit={submit}>
                <input ref={input} value={draft} aria-label="New task" maxLength={TITLE_LIMIT}
                    placeholder={locked ? "Task limit reached" : "Add a task…"}
                    disabled={locked} onChange={(e) => setDraft(e.target.value)} />
                <button className="primary" disabled={locked || !draft.trim()} aria-label="Add task" title="Add task">
                    <Plus />
                </button>
            </form>
            {(full || draft.length === TITLE_LIMIT) && (
                <p className="task-hint" role="status">
                    {locked ? "Finish or remove a task to add one." : full
                        ? "Adding replaces the first done task." : "36-character limit reached."}
                </p>
            )}
            <ul ref={list} aria-label="Task list">
                {!tasks.length && (
                    <li className="empty-list">
                        <span className="sprout" aria-hidden="true" />
                        What’s first today?
                    </li>
                )}
                {tasks.map((task, index) => {
                    const open = expanded === task.id;
                    return (
                        <li key={task.id} draggable={!editing}
                            data-dragging={dragging === task.id}
                            onDragStart={(e) => {
                                setDragging(task.id);
                                e.dataTransfer.effectAllowed = "move";
                                e.dataTransfer.setData("text/plain", task.id);
                            }}
                            onDragOver={(e) => { if (dragging) e.preventDefault(); }}
                            onDrop={(e) => {
                                e.preventDefault();
                                const source = tasks.find((t) => t.id === dragging);
                                if (source) reorder(source, index);
                                setDragging(null);
                            }}
                            onDragEnd={() => setDragging(null)}
                            onKeyDown={(e) => {
                                if (e.key === "Escape" && open) {
                                    setExpanded(null);
                                    focusActions(task.id);
                                }
                            }}>
                            {editing === task.id ? (
                                <input autoFocus defaultValue={task.title} aria-label="Rename task"
                                    maxLength={TITLE_LIMIT} onFocus={(e) => e.target.select()}
                                    onBlur={(e) => {
                                        const title = e.currentTarget.value.trim();
                                        if (title && title !== task.title) rename(task.id, title);
                                        setEditing(null);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.nativeEvent.isComposing) return;
                                        if (e.key === "Escape") e.currentTarget.value = task.title;
                                        if (e.key === "Escape" || e.key === "Enter") {
                                            e.currentTarget.blur();
                                            focusActions(task.id);
                                        }
                                    }} />
                            ) : (
                                <div className="task-row">
                                    <button role="checkbox" aria-checked={task.done} aria-label={task.title}
                                        title={task.done ? "Reopen task" : "Complete task"}
                                        onClick={(e) => {
                                            const button = e.currentTarget;
                                            complete(task.id);
                                            setExpanded(null);
                                            setMessage(`${task.title} ${task.done ? "reopened" : "completed"}`);
                                            if (e.detail === 0) requestAnimationFrame(() => button.focus());
                                        }}>
                                        <span>{task.done && <Check />}</span>
                                    </button>
                                    <span className="task-title" onDoubleClick={() => edit(task)}
                                        title="Double-click to rename">{task.title}</span>
                                    <button aria-label={`Favorite ${task.title}`} aria-pressed={task.favorite}
                                        title={task.favorite ? "Remove favorite" : "Favorite"}
                                        onClick={() => favorite(task.id)}>
                                        <Star fill={task.favorite ? "currentColor" : "none"} />
                                    </button>
                                    <button id={`actions-${task.id}`} aria-expanded={open}
                                        aria-label={`Actions for ${task.title}`} title="Task actions"
                                        onClick={(e) => {
                                            const row = e.currentTarget.closest("li");
                                            setExpanded(open ? null : task.id);
                                            if (!open) requestAnimationFrame(() => row?.scrollIntoView({ block: "nearest" }));
                                        }}>
                                        {open ? <X /> : <Ellipsis />}
                                    </button>
                                </div>
                            )}
                            {open && (
                                <div className="task-actions" role="group" aria-label={task.title}>
                                    <button onClick={() => edit(task)}><Pencil /> Rename</button>
                                    <button aria-label="Move up" title="Move up" disabled={!index}
                                        onClick={() => reorder(task, index - 1)}><ArrowUp /></button>
                                    <button aria-label="Move down" title="Move down" disabled={index === tasks.length - 1}
                                        onClick={() => reorder(task, index + 1)}><ArrowDown /></button>
                                    <button title="Delete task" aria-label="Delete task" onClick={() => {
                                        remove(task.id);
                                        setDeleted({ task, index });
                                        setMessage(`Deleted ${task.title}`);
                                        setExpanded(null);
                                        requestAnimationFrame(() => undo.current?.focus());
                                    }}><Trash2 /></button>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
