import { create } from "zustand";
import {
    DEFAULT_SETTINGS,
    type AppSettings,
    type Task,
    type TimerMode,
    type OpacityPreset,
} from "@/types";
import {
    readJsonFile,
    writeJsonFile,
    notify,
    setAlwaysOnTop as tauriSetAlwaysOnTop,
} from "@/lib/tauri";
import {
    playTaskComplete,
    playTimerComplete,
    playReset,
    playClick,
} from "@/lib/audio";

// Hard ceiling on the number of tasks.
// This is enforced inside the store so no UI path can bypass the limit.
export const MAX_TASKS = 10;

// Represents an animation event sent to the slime companion.
interface SlimeEvent {
    kind: "jump" | "death";
    id: number;
}

// Contains all persistent and runtime state used by the application.
interface AppState {
    // Indicates whether saved settings and tasks have finished loading.
    hydrated: boolean;

    // User-configurable application settings.
    settings: AppSettings;

    // Tasks currently stored by the user, in their manual display order.
    tasks: Task[];

    // Current Pomodoro mode.
    mode: TimerMode;

    // Remaining seconds in the current Pomodoro session.
    secondsLeft: number;
    sessionDuration: number;

    // Indicates whether the current timer is actively running.
    isRunning: boolean;

    // Current Pomodoro cycle number.
    cycle: number;

    // Latest event that should trigger a slime animation.
    lastEvent: SlimeEvent | null;

    // Loads persisted settings and tasks from storage.
    hydrate: () => Promise<void>;

    // Updates the application's opacity setting.
    setOpacity: (opacity: OpacityPreset) => void;

    // Enables or disables the native background blur effect.
    toggleBlurBackground: () => void;

    // Shows or hides the slime sprite animation.
    toggleShowSlime: () => void;

    // Shows or hides the Timer module.
    toggleShowTimer: () => void;

    // Shows or hides the Todo list.
    toggleShowTodo: () => void;

    // Enables or disables application sounds.
    toggleSound: () => void;

    // Enables or disables desktop notifications.
    toggleNotifications: () => void;

    // Enables or disables the native always-on-top behavior.
    toggleAlwaysOnTop: () => void;

    // Updates one or more Pomodoro timer settings.
    updateTimerSettings: (
        partial: Partial<AppSettings["timer"]>,
    ) => void;

    // Selects the active visual theme by its registry ID.
    setTheme: (themeId: string) => void;

    // Creates a new task at the beginning of the task list.
    addTask: (title: string) => void;

    // Toggles the completed state of a task.
    toggleTaskDone: (id: string) => void;

    // Toggles the favorite state of a task.
    toggleTaskFavorite: (id: string) => void;

    // Changes the title of an existing task.
    renameTask: (id: string, title: string) => void;

    // Removes a task from the list.
    deleteTask: (id: string) => void;
    restoreTask: (task: Task, index: number) => void;

    moveTask: (taskId: string, targetIndex: number) => void;

    // Starts or pauses the current Pomodoro session.
    startPause: () => void;

    // Stops the current session and resets its timer.
    resetSession: () => void;

    // Skips the current session and advances to the next Pomodoro mode.
    skipSession: () => void;

    // Advances the timer by one second.
    tick: () => void;

    // Resets the current Pomodoro cycle counter to one.
    resetCycles: () => void;

    // Clears the latest slime animation event.
    clearLastEvent: () => void;
}

/**
 * Returns the duration, in seconds, associated with a given Pomodoro mode.
 */
function secondsForMode(
    mode: TimerMode,
    settings: AppSettings,
): number {
    const t = settings.timer;

    if (mode === "focus") {
        return t.focusMinutes * 60;
    }

    if (mode === "short-break") {
        return t.shortBreakMinutes * 60;
    }

    return t.longBreakMinutes * 60;
}

/**
 * Persists the current application settings to the local configuration file.
 */
function persistSettings(settings: AppSettings): void {
    void writeJsonFile("config.json", settings);
}

/**
 * Persists the current task order and task data to the local task file.
 */
function persistTasks(tasks: Task[]): void {
    void writeJsonFile("tasks.json", tasks);
}

// Generates unique IDs for slime animation events.
let eventCounter = 0;

/**
 * Main Zustand store containing application state and all state-changing actions.
 */
export const useAppStore = create<AppState>((set) => ({
    hydrated: false,
    settings: DEFAULT_SETTINGS,
    tasks: [],

    mode: "focus",
    secondsLeft: DEFAULT_SETTINGS.timer.focusMinutes * 60,
    sessionDuration: DEFAULT_SETTINGS.timer.focusMinutes * 60,
    isRunning: false,
    cycle: 1,
    lastEvent: null,

    /**
     * Loads saved settings and tasks from persistent storage.
     *
     * If no saved data exists, the application falls back to the
     * default settings and an empty task list.
     */
    hydrate: async () => {
        const [storedSettings, storedTasks] = await Promise.all([
            readJsonFile<AppSettings>("config.json"),
            readJsonFile<Task[]>("tasks.json"),
        ]);

        /*
         * Merge persisted settings over the defaults.
         *
         * This also provides new properties (e.g. showSlime, showTimer,
         * themeId) to existing configuration files that were created
         * before those settings existed. A settings file with no
         * showTimer at all falls straight through to
         * DEFAULT_SETTINGS.showTimer (true), preserving prior behavior.
         */
        const settings = {
            ...DEFAULT_SETTINGS,
            ...(storedSettings ?? {}),
            timer: { ...DEFAULT_SETTINGS.timer, ...storedSettings?.timer },
        };

        const tasks = storedTasks ?? [];
        if (!Array.isArray(tasks) || tasks.length > MAX_TASKS ||
            tasks.some(task => typeof task?.id !== "string" || typeof task.title !== "string")) {
            throw new Error("Invalid saved tasks");
        }
        for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof AppSettings)[]) {
            if (typeof settings[key] !== typeof DEFAULT_SETTINGS[key]) {
                throw new Error("Invalid saved settings");
            }
        }
        const { timer } = settings;
        const counts = [timer.focusMinutes, timer.shortBreakMinutes, timer.longBreakMinutes, timer.cyclesBeforeLongBreak];
        if (!counts.every(value => Number.isSafeInteger(value) && value > 0 && value <= 999) ||
            typeof timer.autoStartNext !== "boolean") {
            throw new Error("Invalid timer settings");
        }

        set({
            settings,
            tasks,
            secondsLeft: secondsForMode("focus", settings),
            sessionDuration: secondsForMode("focus", settings),
            hydrated: true,
        });
    },

    /**
     * Changes the application's transparency percentage and saves it.
     */
    setOpacity: (opacity) =>
        set((state) => {
            const settings = {
                ...state.settings,
                opacity,
            };

            persistSettings(settings);

            return { settings };
        }),

    /**
     * Toggles the native background blur effect and saves the preference.
     *
     * The actual platform-specific window effect is applied by the
     * application layer after the setting changes.
     */
    toggleBlurBackground: () =>
        set((state) => {
            const settings = {
                ...state.settings,
                blurBackground: !state.settings.blurBackground,
            };

            persistSettings(settings);

            return { settings };
        }),

    /**
     * Toggles visibility of the slime sprite animation and saves
     * the preference.
     *
     * Disabling this setting only changes the UI rendering.
     * The native window dimensions remain controlled by the Todo
     * visibility setting.
     */
    toggleShowSlime: () =>
        set((state) => {
            const settings = {
                ...state.settings,
                showSlime: !state.settings.showSlime,
            };

            persistSettings(settings);

            return { settings };
        }),

    /**
     * Toggles visibility of the Timer module and saves the preference.
     *
     * Like showSlime, this only affects UI rendering — native window
     * height continues to be driven by Todo visibility.
     */
    toggleShowTimer: () =>
        set((state) => {
            const settings = {
                ...state.settings,
                showTimer: !state.settings.showTimer,
            };

            persistSettings(settings);

            return { settings };
        }),

    /**
     * Toggles visibility of the Todo section and saves the preference.
     */
    toggleShowTodo: () =>
        set((state) => {
            const settings = {
                ...state.settings,
                showTodo: !state.settings.showTodo,
            };

            persistSettings(settings);

            return { settings };
        }),

    /**
     * Toggles application sound effects and saves the preference.
     */
    toggleSound: () =>
        set((state) => {
            const settings = {
                ...state.settings,
                soundEnabled: !state.settings.soundEnabled,
            };

            persistSettings(settings);

            return { settings };
        }),

    /**
     * Toggles desktop notifications and saves the preference.
     */
    toggleNotifications: () =>
        set((state) => {
            const settings = {
                ...state.settings,
                notificationsEnabled:
                    !state.settings.notificationsEnabled,
            };

            persistSettings(settings);

            return { settings };
        }),

    /**
     * Toggles the native always-on-top behavior of the window.
     */
    toggleAlwaysOnTop: () =>
        set((state) => {
            const enabled = !state.settings.alwaysOnTop;

            void tauriSetAlwaysOnTop(enabled);

            const settings = {
                ...state.settings,
                alwaysOnTop: enabled,
            };

            persistSettings(settings);

            return { settings };
        }),

    updateTimerSettings: (partial) =>
        set((state) => {
            const timer = {
                ...state.settings.timer,
                ...partial,
            };

            const settings = {
                ...state.settings,
                timer,
            };

            persistSettings(settings);

            const inProgress = state.isRunning || state.secondsLeft < state.sessionDuration;
            const duration = secondsForMode(state.mode, settings);
            return {
                settings,
                cycle: Math.min(state.cycle, timer.cyclesBeforeLongBreak),
                ...(!inProgress && { secondsLeft: duration, sessionDuration: duration }),
            };
        }),

    /**
     * Selects the active theme by ID and persists the preference.
     *
     * Only the theme ID is stored — the store never imports the theme
     * registry itself, keeping theme content and app state independent.
     * Timer state and tasks are intentionally untouched.
     */
    setTheme: (themeId) =>
        set((state) => {
            const settings = {
                ...state.settings,
                themeId,
            };

            persistSettings(settings);

            return { settings };
        }),

    /**
     * Adds a new task to the beginning of the manually ordered list.
     *
     * Empty titles are ignored, and the global MAX_TASKS limit is
     * enforced here regardless of whether the UI has disabled the input.
     *
     * When the list is full, the first completed task is automatically
     * removed to make room for the new task. If all tasks are still
     * active, the new task is rejected.
     */
    addTask: (title) =>
        set((state) => {
            const trimmed = title.trim();

            if (!trimmed) {
                return state;
            }

            let existingTasks = state.tasks;

            // When the task limit has been reached, remove the first
            // completed task so the new task can take its place.
            if (existingTasks.length >= MAX_TASKS) {
                const completedIndex = existingTasks.findIndex(
                    (task) => task.done,
                );

                // If there are no completed tasks, the list is full
                // of active tasks and no new task can be added.
                if (completedIndex === -1) {
                    return state;
                }

                existingTasks = existingTasks.filter(
                    (_, index) => index !== completedIndex,
                );
            }

            const task: Task = {
                id: crypto.randomUUID(),
                title: trimmed,
                done: false,
                favorite: false,
                createdAt: Date.now(),
            };

            const tasks = [task, ...existingTasks];

            persistTasks(tasks);

            if (state.settings.soundEnabled) {
                playClick();
            }

            return { tasks };
        }),

    /**
     * Toggles whether a task is marked as completed.
     *
     * Completing a task moves it to the end of the task list so that
     * completed tasks remain below active tasks.
     *
     * Reopening a completed task moves it back to the beginning of
     * the active task section, before the remaining completed tasks.
     *
     * Completing a task also triggers the slime's jump animation
     * and optionally plays the task completion sound.
     */
    toggleTaskDone: (id) =>
        set((state) => {
            const taskIndex = state.tasks.findIndex(
                (task) => task.id === id,
            );

            if (taskIndex === -1) {
                return state;
            }

            const task = state.tasks[taskIndex];
            const willBeDone = !task.done;

            // Remove the task from its current position before
            // placing it in its new active or completed section.
            const remainingTasks = state.tasks.filter(
                (currentTask) => currentTask.id !== id,
            );

            let tasks: Task[];

            if (willBeDone) {
                // Completed tasks are always placed at the end.
                tasks = [
                    ...remainingTasks,
                    {
                        ...task,
                        done: true,
                    },
                ];
            } else {
                // Reopened tasks return to the beginning of the
                // active section, before all completed tasks.
                const firstCompletedIndex =
                    remainingTasks.findIndex(
                        (currentTask) => currentTask.done,
                    );

                const updatedTask = {
                    ...task,
                    done: false,
                };

                if (firstCompletedIndex === -1) {
                    tasks = [
                        updatedTask,
                        ...remainingTasks,
                    ];
                } else {
                    tasks = [
                        ...remainingTasks.slice(
                            0,
                            firstCompletedIndex,
                        ),
                        updatedTask,
                        ...remainingTasks.slice(
                            firstCompletedIndex,
                        ),
                    ];
                }
            }

            persistTasks(tasks);

            if (
                willBeDone &&
                state.settings.soundEnabled
            ) {
                playTaskComplete();
            }

            return {
                tasks,
                lastEvent: willBeDone
                    ? {
                        kind: "jump",
                        id: ++eventCounter,
                    }
                    : state.lastEvent,
            };
        }),

    /**
     * Toggles the favorite state of a task.
     *
     * Favoriting does not change the task's position because task
     * ordering is now controlled manually by the user.
     */
    toggleTaskFavorite: (id) =>
        set((state) => {
            const tasks = state.tasks.map((task) =>
                task.id === id
                    ? {
                        ...task,
                        favorite: !task.favorite,
                    }
                    : task,
            );

            persistTasks(tasks);

            return { tasks };
        }),

    /**
     * Renames an existing task and persists the updated task list.
     */
    renameTask: (id, title) =>
        set((state) => {
            const trimmed = title.trim();

            if (!trimmed) {
                return state;
            }

            const tasks = state.tasks.map((task) =>
                task.id === id
                    ? {
                        ...task,
                        title: trimmed,
                    }
                    : task,
            );

            persistTasks(tasks);

            return { tasks };
        }),

    restoreTask: (task, index) =>
        set((state) => {
            if (state.tasks.length >= MAX_TASKS || state.tasks.some((item) => item.id === task.id)) {
                return state;
            }
            const tasks = [...state.tasks];
            tasks.splice(index, 0, task);
            persistTasks(tasks);
            return { tasks };
        }),

    deleteTask: (id) =>
        set((state) => {
            const tasks = state.tasks.filter(
                (task) => task.id !== id,
            );

            persistTasks(tasks);

            return { tasks };
        }),

    /**
     * Moves a task directly to a specific position.
     *
     * Used by the arrow buttons and drag and drop.
     */
    moveTask: (taskId, targetIndex) =>
        set((state) => {
            const currentIndex = state.tasks.findIndex(
                (task) => task.id === taskId,
            );

            if (
                currentIndex === -1 ||
                targetIndex < 0 ||
                targetIndex >= state.tasks.length ||
                currentIndex === targetIndex
            ) {
                return state;
            }

            const tasks = [...state.tasks];
            const [movedTask] = tasks.splice(currentIndex, 1);

            tasks.splice(targetIndex, 0, movedTask);

            persistTasks(tasks);

            return { tasks };
        }),

    /**
     * Starts or pauses the current Pomodoro session.
     */
    startPause: () =>
        set((state) => {
            const isRunning = !state.isRunning;

            if (
                isRunning &&
                state.settings.soundEnabled
            ) {
                playClick();
            }

            return { isRunning };
        }),

    /**
     * Stops the current session, restores its original duration,
     * and triggers the slime's death/reset animation.
     */
    resetSession: () =>
        set((state) => {
            if (state.settings.soundEnabled) {
                playReset();
            }

            return {
                isRunning: false,
                sessionDuration: secondsForMode(state.mode, state.settings),
                secondsLeft: secondsForMode(
                    state.mode,
                    state.settings,
                ),
                lastEvent: {
                    kind: "death",
                    id: ++eventCounter,
                },
            };
        }),

    /**
     * Resets the Pomodoro cycle counter to one without
     * changing the current session, timer, or timer settings.
     */
    resetCycles: () =>
        set({
            cycle: 1,
        }),

    /**
     * Skips the current Pomodoro session and advances to the
     * next appropriate focus or break period.
     */
    skipSession: () =>
        set((state) => computeAdvance(state, false)),

    /**
     * Advances the timer by one second.
     *
     * When the countdown reaches zero, the current session is
     * completed and the next Pomodoro period is started.
     */
    tick: () =>
        set((state) => {
            if (!state.isRunning) {
                return state;
            }

            if (state.secondsLeft > 1) {
                return {
                    secondsLeft: state.secondsLeft - 1,
                };
            }

            return computeAdvance(state, true);
        }),

    /**
     * Removes the current slime animation event after the
     * corresponding animation has finished playing.
     */
    clearLastEvent: () =>
        set({
            lastEvent: null,
        }),
}));

/**
 * Calculates the next Pomodoro mode and cycle after a session
 * is skipped or completed.
 *
 * Focus sessions lead to either a short or long break.
 * Break sessions return to focus. After a long break, the
 * Pomodoro cycle counter starts again at one.
 */
function computeAdvance(
    state: AppState,
    completed: boolean,
): Partial<AppState> {
    const { settings } = state;

    let nextMode: TimerMode;
    let nextCycle = state.cycle;

    if (state.mode === "focus") {
        const isLongBreakDue =
            state.cycle >=
            settings.timer.cyclesBeforeLongBreak;

        nextMode = isLongBreakDue
            ? "long-break"
            : "short-break";
    } else {
        nextMode = "focus";

        if (state.mode === "long-break") {
            nextCycle = 1;
        } else {
            nextCycle = state.cycle % settings.timer.cyclesBeforeLongBreak + 1;
        }
    }

    // Completed sessions play the completion sound and may
    // trigger a desktop notification.
    if (completed) {
        if (settings.soundEnabled) {
            playTimerComplete();
        }

        if (settings.notificationsEnabled) {
            const label =
                state.mode === "focus"
                    ? "Focus session complete — nice work!"
                    : "Break's over — ready for another round?";

            void notify(
                "slimy.doro",
                label,
            );
        }
    }

    return {
        mode: nextMode,
        cycle: nextCycle,
        sessionDuration: secondsForMode(nextMode, settings),
        secondsLeft: secondsForMode(
            nextMode,
            settings,
        ),
        isRunning:
        settings.timer.autoStartNext,
        lastEvent: completed
            ? {
                kind: "jump",
                id: ++eventCounter,
            }
            : state.lastEvent,
    };
}