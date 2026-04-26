const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = 3000;

const DATA_DIR = path.join(__dirname, 'data');
const TODOS_FILE = path.join(DATA_DIR, 'todos.json');

let isWriting = false;
const writeQueue = [];

function log(message, type = 'info') {
  const timestamp = new Date().toISOString();
  const prefix = {
    info: 'ℹ️',
    success: '✅',
    warning: '⚠️',
    error: '❌',
    debug: '🔧'
  }[type] || 'ℹ️';
  
  console.log(`[${timestamp}] ${prefix} ${message}`);
}

app.use(cors());
app.use(express.json());

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    log(`创建数据目录: ${DATA_DIR}`, 'success');
  }
}

function ensureDataFile() {
  ensureDataDir();
  if (!fs.existsSync(TODOS_FILE)) {
    const initialData = {
      todos: [
        { id: 1, text: '学习Vue.js框架', completed: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
        { id: 2, text: '开发待办事项应用', completed: true, createdAt: new Date(Date.now() - 86400000).toISOString(), updatedAt: new Date(Date.now() - 3600000).toISOString() },
        { id: 3, text: '实现数据持久化功能', completed: false, createdAt: new Date(Date.now() - 1800000).toISOString(), updatedAt: new Date(Date.now() - 1800000).toISOString() }
      ],
      nextId: 4
    };
    fs.writeFileSync(TODOS_FILE, JSON.stringify(initialData, null, 2), 'utf-8');
    log(`创建初始数据文件: ${TODOS_FILE}`, 'success');
  }
}

function readTodos() {
  try {
    ensureDataFile();
    const data = fs.readFileSync(TODOS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    log(`读取数据文件失败: ${error.message}`, 'error');
    return { todos: [], nextId: 1 };
  }
}

async function saveTodos(data) {
  return new Promise((resolve, reject) => {
    const executeWrite = () => {
      isWriting = true;
      try {
        ensureDataDir();
        fs.writeFileSync(TODOS_FILE, JSON.stringify(data, null, 2), 'utf-8');
        log('数据保存成功', 'success');
        isWriting = false;
        processNextWrite();
        resolve(true);
      } catch (error) {
        log(`保存数据失败: ${error.message}`, 'error');
        isWriting = false;
        processNextWrite();
        reject(error);
      }
    };

    const processNextWrite = () => {
      if (writeQueue.length > 0) {
        const next = writeQueue.shift();
        next();
      }
    };

    if (isWriting) {
      log('写入操作排队中...', 'warning');
      writeQueue.push(executeWrite);
    } else {
      executeWrite();
    }
  });
}

function successResponse(res, data = null, message = '操作成功', status = 200) {
  res.status(status).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  });
}

function errorResponse(res, message = '操作失败', error = null, status = 500) {
  log(`API错误: ${message}`, 'error');
  res.status(status).json({
    success: false,
    message,
    error: error ? error.message : null,
    timestamp: new Date().toISOString()
  });
}

app.get('/api/todos', (req, res) => {
  log('GET /api/todos - 获取所有待办事项', 'info');
  try {
    const { todos } = readTodos();
    log(`获取到 ${todos.length} 个待办事项`, 'success');
    successResponse(res, { todos, total: todos.length }, '获取待办事项列表成功');
  } catch (error) {
    errorResponse(res, '获取待办事项失败', error, 500);
  }
});

app.get('/api/todos/:id', (req, res) => {
  log(`GET /api/todos/${req.params.id} - 获取单个待办事项`, 'info');
  try {
    const id = parseInt(req.params.id);
    
    if (isNaN(id)) {
      return errorResponse(res, '无效的待办事项ID', null, 400);
    }
    
    const { todos } = readTodos();
    const todo = todos.find(t => t.id === id);
    
    if (!todo) {
      log(`待办事项 ${id} 不存在`, 'warning');
      return errorResponse(res, '待办事项不存在', null, 404);
    }
    
    log(`获取待办事项 ${id} 成功`, 'success');
    successResponse(res, { todo }, '获取待办事项详情成功');
  } catch (error) {
    errorResponse(res, '获取待办事项详情失败', error, 500);
  }
});

app.post('/api/todos', async (req, res) => {
  log('POST /api/todos - 新增待办事项', 'info');
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string' || text.trim() === '') {
      log('待办事项内容为空', 'warning');
      return errorResponse(res, '待办事项内容不能为空', null, 400);
    }
    
    const data = readTodos();
    const newTodo = {
      id: data.nextId++,
      text: text.trim(),
      completed: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    data.todos.push(newTodo);
    
    try {
      await saveTodos(data);
      log(`新增待办事项成功: ${newTodo.text}`, 'success');
      successResponse(res, { todo: newTodo }, '添加待办事项成功', 201);
    } catch (saveError) {
      errorResponse(res, '保存待办事项失败', saveError, 500);
    }
  } catch (error) {
    errorResponse(res, '添加待办事项失败', error, 500);
  }
});

app.put('/api/todos/:id', async (req, res) => {
  log(`PUT /api/todos/${req.params.id} - 更新待办事项`, 'info');
  try {
    const id = parseInt(req.params.id);
    const { text, completed } = req.body;
    
    if (isNaN(id)) {
      return errorResponse(res, '无效的待办事项ID', null, 400);
    }
    
    const data = readTodos();
    const index = data.todos.findIndex(t => t.id === id);
    
    if (index === -1) {
      log(`待办事项 ${id} 不存在`, 'warning');
      return errorResponse(res, '待办事项不存在', null, 404);
    }
    
    const todo = data.todos[index];
    let updated = false;
    
    if (text !== undefined && typeof text === 'string') {
      if (text.trim() === '') {
        return errorResponse(res, '待办事项内容不能为空', null, 400);
      }
      if (todo.text !== text.trim()) {
        todo.text = text.trim();
        updated = true;
      }
    }
    
    if (completed !== undefined && typeof completed === 'boolean') {
      if (todo.completed !== completed) {
        todo.completed = completed;
        updated = true;
      }
    }
    
    todo.updatedAt = new Date().toISOString();
    
    try {
      await saveTodos(data);
      log(`更新待办事项 ${id} 成功`, 'success');
      successResponse(res, { todo }, '更新待办事项成功');
    } catch (saveError) {
      errorResponse(res, '保存待办事项失败', saveError, 500);
    }
  } catch (error) {
    errorResponse(res, '更新待办事项失败', error, 500);
  }
});

app.put('/api/todos/:id/toggle', async (req, res) => {
  log(`PUT /api/todos/${req.params.id}/toggle - 切换待办事项状态`, 'info');
  try {
    const id = parseInt(req.params.id);
    
    if (isNaN(id)) {
      return errorResponse(res, '无效的待办事项ID', null, 400);
    }
    
    const data = readTodos();
    const index = data.todos.findIndex(t => t.id === id);
    
    if (index === -1) {
      log(`待办事项 ${id} 不存在`, 'warning');
      return errorResponse(res, '待办事项不存在', null, 404);
    }
    
    const todo = data.todos[index];
    todo.completed = !todo.completed;
    todo.updatedAt = new Date().toISOString();
    
    try {
      await saveTodos(data);
      const statusText = todo.completed ? '已标记为完成' : '已标记为未完成';
      log(`待办事项 ${id} ${statusText}`, 'success');
      successResponse(res, { todo }, `待办事项${statusText}`);
    } catch (saveError) {
      errorResponse(res, '保存待办事项失败', saveError, 500);
    }
  } catch (error) {
    errorResponse(res, '切换待办事项状态失败', error, 500);
  }
});

app.delete('/api/todos/:id', async (req, res) => {
  log(`DELETE /api/todos/${req.params.id} - 删除待办事项`, 'info');
  try {
    const id = parseInt(req.params.id);
    
    if (isNaN(id)) {
      return errorResponse(res, '无效的待办事项ID', null, 400);
    }
    
    const data = readTodos();
    const index = data.todos.findIndex(t => t.id === id);
    
    if (index === -1) {
      log(`待办事项 ${id} 不存在`, 'warning');
      return errorResponse(res, '待办事项不存在', null, 404);
    }
    
    const deletedTodo = data.todos.splice(index, 1)[0];
    
    try {
      await saveTodos(data);
      log(`删除待办事项 ${id} 成功: ${deletedTodo.text}`, 'success');
      successResponse(res, { deletedTodo, remaining: data.todos.length }, '删除待办事项成功');
    } catch (saveError) {
      errorResponse(res, '保存待办事项失败', saveError, 500);
    }
  } catch (error) {
    errorResponse(res, '删除待办事项失败', error, 500);
  }
});

app.delete('/api/todos/completed', async (req, res) => {
  log('DELETE /api/todos/completed - 批量删除已完成待办事项', 'info');
  try {
    const data = readTodos();
    const completedCount = data.todos.filter(t => t.completed).length;
    
    if (completedCount === 0) {
      log('没有已完成的待办事项需要删除', 'warning');
      return successResponse(res, { deletedCount: 0, remaining: data.todos.length }, '没有已完成的待办事项');
    }
    
    data.todos = data.todos.filter(t => !t.completed);
    
    try {
      await saveTodos(data);
      log(`批量删除 ${completedCount} 个已完成待办事项成功`, 'success');
      successResponse(
        res, 
        { deletedCount: completedCount, remaining: data.todos.length },
        `已删除 ${completedCount} 个已完成的待办事项`
      );
    } catch (saveError) {
      errorResponse(res, '保存待办事项失败', saveError, 500);
    }
  } catch (error) {
    errorResponse(res, '批量删除待办事项失败', error, 500);
  }
});

app.use((err, req, res, next) => {
  log(`全局错误处理: ${err.message}`, 'error');
  errorResponse(res, '服务器内部错误', err, 500);
});

app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`  🚀 待办事项API服务器已启动`);
  console.log(`========================================`);
  console.log(`  访问地址: http://localhost:${PORT}`);
  console.log(`  数据文件: ${TODOS_FILE}`);
  console.log(`\n  API端点:`);
  console.log(`  ┌─────────────────────────────────────────────────┐`);
  console.log(`  │  GET    /api/todos           - 获取所有待办事项`);
  console.log(`  │  GET    /api/todos/:id       - 获取单个待办事项`);
  console.log(`  │  POST   /api/todos           - 新增待办事项`);
  console.log(`  │  PUT    /api/todos/:id       - 更新待办事项`);
  console.log(`  │  PUT    /api/todos/:id/toggle- 切换完成状态`);
  console.log(`  │  DELETE /api/todos/:id       - 删除待办事项`);
  console.log(`  │  DELETE /api/todos/completed - 批量删除已完成`);
  console.log(`  └─────────────────────────────────────────────────┘`);
  console.log(`\n  🛡️  安全特性:`);
  console.log(`     ✅ 文件写入队列（防止并发冲突）`);
  console.log(`     ✅ 请求ID验证`);
  console.log(`     ✅ 输入参数校验`);
  console.log(`     ✅ 完整日志记录`);
  console.log(`\n  💡 数据已持久化到JSON文件，服务器重启后数据不会丢失`);
  console.log(`========================================\n`);
  
  ensureDataFile();
  log('服务器初始化完成', 'success');
});