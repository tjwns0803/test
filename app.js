const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwd5uHtmkR0Syv3-bZXUH6NFRkWf6mFMtyzgxK-MRj0xA37LXAhtcbDboEKH8R3szUz/exec";

let allTasks = [];

document.querySelectorAll('.btn-group').forEach(group => {
  group.addEventListener('click', e => {
    if (e.target.classList.contains('select-btn')) {
      group.querySelectorAll('.select-btn').forEach(btn => btn.classList.remove('active'));
      e.target.classList.add('active');
    }
  });
});

window.addEventListener('DOMContentLoaded', () => {
  const savedProject = localStorage.getItem('ts_project');
  const savedName = localStorage.getItem('ts_name');
  const savedRole = localStorage.getItem('ts_role');

  if (document.getElementById('project-input') && savedProject) {
    document.getElementById('project-input').value = savedProject;
    document.getElementById('name-input').value = savedName || '';
    document.querySelectorAll('#role-group .select-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.val === savedRole);
    });
    document.getElementById('session-status').innerText = `현재 접속: [${savedProject}] ${savedName} (${savedRole})`;
  }
});

function saveUserSession() {
  const project = document.getElementById('project-input').value.trim();
  const name = document.getElementById('name-input').value.trim();
  const roleBtn = document.querySelector('#role-group .select-btn.active');
  const role = roleBtn ? roleBtn.dataset.val : '팀원';

  if (!project || !name) {
    alert("프로젝트명과 내 이름을 모두 입력해주세요!");
    return;
  }

  localStorage.setItem('ts_project', project);
  localStorage.setItem('ts_name', name);
  localStorage.setItem('ts_role', role);

  document.getElementById('session-status').innerText = `입장 완료: [${project}] ${name} (${role})`;
}

async function addTask() {
  const project = localStorage.getItem('ts_project');
  const assignee = localStorage.getItem('ts_name');
  const partBtn = document.querySelector('#part-group .select-btn.active');
  const part = partBtn ? partBtn.dataset.val : '기타';
  const task = document.getElementById('task-input').value.trim();

  if (!project || !assignee) {
    alert("먼저 위에서 프로젝트명과 내 이름을 입력하고 입장해주세요!");
    return;
  }
  if (!task) {
    alert("할 일 내용을 입력해주세요!");
    return;
  }

  const payload = {
    action: "add",
    id: Date.now().toString(),
    project: project,
    assignee: assignee,
    part: part,
    task: task
  };

  try {
    await fetch(SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    document.getElementById('task-input').value = "";
    const toast = document.getElementById('toast-msg');
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 2500);
  } catch (err) {
    alert("저장 중 오류가 발생했습니다. 네트워크 또는 배포 권한을 확인해주세요.");
  }
}

async function loadTasksForList() {
  const project = localStorage.getItem('ts_project') || '';
  const name = localStorage.getItem('ts_name') || '미설정';
  const role = localStorage.getItem('ts_role') || '팀원';

  const banner = document.getElementById('current-user-banner');
  if (banner) {
    banner.innerText = project ? `[${project}] ${name} (${role})` : "할 일 등록 탭에서 먼저 프로젝트에 입장해주세요.";
  }

  try {
    const res = await fetch(SCRIPT_URL);
    const data = await res.json();
    allTasks = data.filter(item => String(item.project) === project).reverse();
    document.getElementById('loading').style.display = 'none';
    renderTaskList(allTasks);
  } catch (err) {
    document.getElementById('loading').innerText = "데이터를 불러오지 못했습니다.";
  }
}

function renderTaskList(tasks) {
  const listEl = document.getElementById('task-list');
  const role = localStorage.getItem('ts_role') || '팀원';
  listEl.innerHTML = "";

  if (tasks.length === 0) {
    listEl.innerHTML = `<p class="loading">등록된 할 일이 없습니다.</p>`;
    return;
  }

  tasks.forEach(item => {
    const isDone = item.done === "O";
    const div = document.createElement('div');
    div.className = 'task-item';
    const safeTask = String(item.task).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');

    const leaderControls = role === "조장" ? `
      <div class="leader-actions">
        <button onclick="editTask('${item.id}', '${safeTask}')">수정</button>
        <button onclick="deleteTask('${item.id}')">삭제</button>
      </div>
    ` : '';

    div.innerHTML = `
      <div class="task-left">
        <input type="checkbox" ${isDone ? "checked" : ""} onchange="toggleDone('${item.id}', this.checked)">
        <div>
          <span class="task-badge">${item.part}</span>
          <div class="task-title ${isDone ? 'done' : ''}">${item.task}</div>
          <div class="task-meta">담당자: ${item.assignee}</div>
        </div>
      </div>
      ${leaderControls}
    `;
    listEl.appendChild(div);
  });
}

function filterTasks(part, btnEl) {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btnEl.classList.add('active');

  if (part === '전체') {
    renderTaskList(allTasks);
  } else {
    renderTaskList(allTasks.filter(t => t.part === part));
  }
}

async function toggleDone(id, isChecked) {
  const newStatus = isChecked ? "O" : "X";
  await fetch(SCRIPT_URL, {
    method: "POST",
    body: JSON.stringify({ action: "toggle", id: id, done: newStatus })
  });
  loadTasksForList();
}

async function editTask(id, oldTask) {
  const newTask = prompt("수정할 할 일 내용을 입력하세요:", oldTask);
  if (!newTask || newTask.trim() === "") return;

  await fetch(SCRIPT_URL, {
    method: "POST",
    body: JSON.stringify({ action: "edit", id: id, task: newTask.trim() })
  });
  loadTasksForList();
}

async function deleteTask(id) {
  if (!confirm("정말 이 할 일을 삭제하시겠습니까?")) return;

  await fetch(SCRIPT_URL, {
    method: "POST",
    body: JSON.stringify({ action: "delete", id: id })
  });
  loadTasksForList();
}

async function loadStats() {
  const project = localStorage.getItem('ts_project') || '';
  document.getElementById('stat-project-title').innerText = project ? `[${project}] 프로젝트 달성률 리포트` : "프로젝트에 먼저 입장해주세요";

  try {
    const res = await fetch(SCRIPT_URL);
    const data = await res.json();
    const projectTasks = data.filter(item => String(item.project) === project);

    const total = projectTasks.length;
    const completed = projectTasks.filter(item => item.done === "O").length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    document.getElementById('percent-text').innerText = `${percent}%`;
    document.getElementById('progress-fill').style.width = `${percent}%`;
    document.getElementById('count-info').innerText = `총 ${total}개 중 ${completed}개 완료`;

    const parts = ["자료조사", "PPT제작", "발표준비", "기타"];
    const partStatsEl = document.getElementById('part-stats');
    partStatsEl.innerHTML = "";

    parts.forEach(p => {
      const pTasks = projectTasks.filter(t => t.part === p);
      const pTotal = pTasks.length;
      const pDone = pTasks.filter(t => t.done === "O").length;
      const pRate = pTotal === 0 ? 0 : Math.round((pDone / pTotal) * 100);

      partStatsEl.innerHTML += `
        <div class="stat-row">
          <div class="stat-label">
            <span>${p} (${pDone}/${pTotal} 완료)</span>
            <span>${pRate}%</span>
          </div>
          <div class="stat-bar-bg">
            <div class="stat-bar-fill" style="width: ${pRate}%;"></div>
          </div>
        </div>
      `;
    });
  } catch (err) {
    document.getElementById('count-info').innerText = "통계 데이터를 불러오지 못했습니다.";
  }
}
