(() => {
  const STORAGE_KEY = "minimal_todo_tasks_v1";
  const STATUSES = ["todo", "process", "done"];
  const PRIORITIES = ["high", "medium", "low"];
  const PRIORITY_WEIGHT = {
    high: 0,
    medium: 1,
    low: 2,
  };
  const PRIORITY_LABELS = {
    high: "High",
    medium: "Medium",
    low: "Low",
  };
  const CATEGORY_LABELS = {
    work: "工作",
    life: "生活",
  };

  // State
  let tasks = loadTasks();
  let currentFilter = "all";
  let draggedTaskId = null;

  // DOM Elements
  const todayDateEl = document.getElementById("today-date");
  const todoForm = document.getElementById("todo-form");
  const todoInput = document.getElementById("todo-input");
  const remainingCountEl = document.getElementById("remaining-count");
  const clearCompletedBtn = document.getElementById("clear-completed-btn");
  const filterTabs = document.querySelectorAll(".filter-tab");
  const countAllEl = document.getElementById("count-all");
  const countWorkEl = document.getElementById("count-work");
  const countLifeEl = document.getElementById("count-life");
  const columns = document.querySelectorAll(".kanban-column");

  const listEls = {
    todo: document.getElementById("list-todo"),
    process: document.getElementById("list-process"),
    done: document.getElementById("list-done"),
  };

  const emptyEls = {
    todo: document.getElementById("empty-todo"),
    process: document.getElementById("empty-process"),
    done: document.getElementById("empty-done"),
  };

  const colCountEls = {
    todo: document.getElementById("col-count-todo"),
    process: document.getElementById("col-count-process"),
    done: document.getElementById("col-count-done"),
  };

  // Initialize
  renderTodayDate();
  bindEvents();
  render();

  function renderTodayDate() {
    const formatter = new Intl.DateTimeFormat("zh-TW", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    });
    todayDateEl.textContent = formatter.format(new Date());
  }

  function normalizeStatus(item) {
    if (STATUSES.includes(item.status)) {
      return item.status;
    }
    // Migrate legacy v1 tasks that only had `completed`
    return item.completed ? "done" : "todo";
  }

  function normalizePriority(priority) {
    return PRIORITIES.includes(priority) ? priority : "medium";
  }

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.text === "string" &&
            (item.category === "work" || item.category === "life")
        )
        .map((item) => {
          const status = normalizeStatus(item);
          return {
            id: item.id,
            text: item.text,
            category: item.category,
            priority: normalizePriority(item.priority),
            status,
            completed: status === "done",
            createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now(),
          };
        });
    } catch {
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota or private mode errors gracefully
    }
  }

  function generateId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function addTask(text, category, priority) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const newTask = {
      id: generateId(),
      text: trimmed,
      category: category === "life" ? "life" : "work",
      priority: normalizePriority(priority),
      status: "todo",
      completed: false,
      createdAt: Date.now(),
    };

    tasks.unshift(newTask);
    saveTasks();
    render();
  }

  function moveTask(id, targetStatus, beforeTaskId = null) {
    if (!STATUSES.includes(targetStatus)) return;
    const taskIndex = tasks.findIndex((t) => t.id === id);
    if (taskIndex === -1) return;

    const [moved] = tasks.splice(taskIndex, 1);
    moved.status = targetStatus;
    moved.completed = targetStatus === "done";

    if (beforeTaskId) {
      const targetIndex = tasks.findIndex((t) => t.id === beforeTaskId);
      if (targetIndex !== -1) {
        tasks.splice(targetIndex, 0, moved);
      } else {
        tasks.push(moved);
      }
    } else {
      tasks.push(moved);
    }

    saveTasks();
    render();
  }

  function deleteTask(id) {
    tasks = tasks.filter((task) => task.id !== id);
    saveTasks();
    render();
  }

  function clearDoneTasks() {
    tasks = tasks.filter((task) => task.status !== "done");
    saveTasks();
    render();
  }

  function getFilteredTasks() {
    if (currentFilter === "all") return tasks;
    return tasks.filter((task) => task.category === currentFilter);
  }

  function createSvgIcon(pathD) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("aria-hidden", "true");

    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("d", pathD);

    svg.appendChild(path);
    return svg;
  }

  function createTaskCard(task) {
    const li = document.createElement("li");
    li.className = "task-card";
    li.draggable = true;
    li.dataset.id = task.id;
    li.dataset.status = task.status;

    const topRow = document.createElement("div");
    topRow.className = "card-top";

    const textEl = document.createElement("span");
    textEl.className = "card-text";
    textEl.textContent = task.text;

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.setAttribute("aria-label", `刪除「${task.text}」`);
    deleteBtn.appendChild(createSvgIcon("M6 18L18 6M6 6l12 12"));
    deleteBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      deleteTask(task.id);
    });

    topRow.append(textEl, deleteBtn);

    const footerRow = document.createElement("div");
    footerRow.className = "card-footer";

    const badgesGroup = document.createElement("div");
    badgesGroup.className = "card-badges";

    const priorityBadge = document.createElement("span");
    priorityBadge.className = `priority-badge badge-${task.priority}`;
    priorityBadge.textContent = PRIORITY_LABELS[task.priority];

    const categoryBadge = document.createElement("span");
    categoryBadge.className = `category-badge badge-${task.category}`;
    categoryBadge.textContent = CATEGORY_LABELS[task.category];

    badgesGroup.append(priorityBadge, categoryBadge);

    const dragHint = document.createElement("span");
    dragHint.className = "drag-hint";
    dragHint.title = "拖曳卡片移動欄位";
    dragHint.appendChild(createSvgIcon("M8 6h.01M8 12h.01M8 18h.01M16 6h.01M16 12h.01M16 18h.01"));

    footerRow.append(badgesGroup, dragHint);
    li.append(topRow, footerRow);

    // Drag events on card
    li.addEventListener("dragstart", (event) => {
      draggedTaskId = task.id;
      li.classList.add("dragging");
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", task.id);
      }
    });

    li.addEventListener("dragend", () => {
      draggedTaskId = null;
      li.classList.remove("dragging");
      columns.forEach((col) => col.classList.remove("drag-over"));
    });

    return li;
  }

  function getDragAfterCardId(listEl, clientY) {
    const cards = [...listEl.querySelectorAll(".task-card:not(.dragging)")];
    let closest = { offset: Number.NEGATIVE_INFINITY, id: null };

    for (const card of cards) {
      const box = card.getBoundingClientRect();
      const offset = clientY - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        closest = { offset, id: card.dataset.id };
      }
    }
    return closest.id;
  }

  function render() {
    const filtered = getFilteredTasks();

    STATUSES.forEach((status) => {
      const listEl = listEls[status];
      const emptyEl = emptyEls[status];
      const colCountEl = colCountEls[status];

      const statusTasks = filtered
        .filter((t) => t.status === status)
        .sort((a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]);
      listEl.replaceChildren();

      if (statusTasks.length === 0) {
        emptyEl.hidden = false;
      } else {
        emptyEl.hidden = true;
        const fragment = document.createDocumentFragment();
        statusTasks.forEach((task) => {
          fragment.appendChild(createTaskCard(task));
        });
        listEl.appendChild(fragment);
      }

      colCountEl.textContent = String(statusTasks.length);
    });

    // Update global filter & header counts
    const workCount = tasks.filter((t) => t.category === "work").length;
    const lifeCount = tasks.filter((t) => t.category === "life").length;
    const remainingCount = tasks.filter((t) => t.status !== "done").length;
    const hasDone = tasks.some((t) => t.status === "done");

    countAllEl.textContent = String(tasks.length);
    countWorkEl.textContent = String(workCount);
    countLifeEl.textContent = String(lifeCount);
    remainingCountEl.textContent = `尚餘 ${remainingCount} 項未完成`;
    clearCompletedBtn.hidden = !hasDone;
  }

  function bindEvents() {
    todoForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const selectedCategory = todoForm.querySelector('input[name="category"]:checked');
      const selectedPriority = todoForm.querySelector('input[name="priority"]:checked');
      const category = selectedCategory ? selectedCategory.value : "work";
      const priority = selectedPriority ? selectedPriority.value : "medium";
      addTask(todoInput.value, category, priority);
      todoInput.value = "";
      todoInput.focus();
    });

    filterTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        currentFilter = tab.dataset.filter || "all";
        filterTabs.forEach((btn) => btn.classList.toggle("active", btn === tab));
        render();
      });
    });

    clearCompletedBtn.addEventListener("click", clearDoneTasks);

    // Drop zone events on each column
    columns.forEach((column) => {
      const targetStatus = column.dataset.status;

      column.addEventListener("dragover", (event) => {
        event.preventDefault();
        if (event.dataTransfer) {
          event.dataTransfer.dropEffect = "move";
        }
        column.classList.add("drag-over");
      });

      column.addEventListener("dragleave", (event) => {
        if (!column.contains(event.relatedTarget)) {
          column.classList.remove("drag-over");
        }
      });

      column.addEventListener("drop", (event) => {
        event.preventDefault();
        column.classList.remove("drag-over");

        const taskId =
          draggedTaskId ||
          (event.dataTransfer ? event.dataTransfer.getData("text/plain") : "");
        if (!taskId) return;

        const beforeCardId = getDragAfterCardId(listEls[targetStatus], event.clientY);
        moveTask(taskId, targetStatus, beforeCardId);
      });
    });
  }
})();
