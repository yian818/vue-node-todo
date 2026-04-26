const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = 3000;

// 数据文件路径
const DATA_DIR = path.join(__dirname, 'data');
const TODOS_FILE = path.join(DATA_DIR, 'todos.json');

// 中间件
app.use(cors());
app.use(express.json());

// 确保数据目录存在
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// 确保数据文件存在
function ensureDataFile() {
  ensureDataDir();
  if (!fs.existsSync(TODOS_FILE)) {
    const initialData = {
      todos: [
        { id: 1, text: '学习Vue.js框架', completed: false, createdAt: new Date().toISOString() },
        { id: 2, text: '开发待办事项应用', completed: true, createdAt: new Date(Date.now() - 86400000).toISOString() }
      ],
      nextId: 3
    };
    fs.writeFileSync(TODOS_FILE, JSON.stringify(initialData, null, 2), 'utf-8');
  }
}

// 读取待办事项数据
function readTodos() {
  try {
    ensureDataFile();
    const data = fs.readFileSync(TODOS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('读取数据文件失败:', error);
    return { todos: [], nextId: 1 };
  }
}

// 保存待办事项数据
function saveTodos(data) {
  try {
    ensureDataDir();
    fs.writeFileSync(TODOS_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('保存数据文件失败:', error);
    return false;
  }
}

// 统一成功响应格式
function successResponse(res, data = null, message = '操作成功', status = 200) {
  res.status(status).json({
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  });
}

// 统一错误响应格式
function errorResponse(res, message = '操作失败', error = null, status = 500) {
  res.status(status).json({
    success: false,
    message,
    error: error ? error.message : null,
    timestamp: new Date().toISOString()
  });
}

// 获取所有待办事项
app.get('/api/todos', (req, res) => {
  try {
    const { todos } = readTodos();
    successResponse(res, { todos, total: todos.length }, '获取待办事项列表成功');
  } catch (error) {
    errorResponse(res, '获取待办事项失败', error, 500);
  }
});

// 获取单个待办事项
app.get('/api/todos/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { todos } = readTodos();
    const todo = todos.find(t => t.id === id);
    
    if (!todo) {
      return errorResponse(res, '待办事项不存在', null, 404);
    }
    
    successResponse(res, { todo }, '获取待办事项详情成功');
  } catch (error) {
    errorResponse(res, '获取待办事项详情失败', error, 500);
  }
});

// 新增待办事项
app.post('/api/todos', (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string' || text.trim() === '') {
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
    
    if (!saveTodos(data)) {
      return errorResponse(res, '保存待办事项失败', null, 500);
    }
    
    successResponse(res, { todo: newTodo }, '添加待办事项成功', 201);
  } catch (error) {
    errorResponse(res, '添加待办事项失败', error, 500);
  }
});

// 更新待办事项（修改文本和状态）
app.put('/api/todos/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { text, completed } = req.body;
    const data = readTodos();
    const index = data.todos.findIndex(t => t.id === id);
    
    if (index === -1) {
      return errorResponse(res, '待办事项不存在', null, 404);
    }
    
    const todo = data.todos[index];
    
    if (text !== undefined && typeof text === 'string') {
      if (text.trim() === '') {
        return errorResponse(res, '待办事项内容不能为空', null, 400);
      }
      todo.text = text.trim();
    }
    
    if (completed !== undefined && typeof completed === 'boolean') {
      todo.completed = completed;
    }
    
    todo.updatedAt = new Date().toISOString();
    
    if (!saveTodos(data)) {
      return errorResponse(res, '保存待办事项失败', null, 500);
    }
    
    successResponse(res, { todo }, '更新待办事项成功');
  } catch (error) {
    errorResponse(res, '更新待办事项失败', error, 500);
  }
});

// 切换待办事项完成状态（PUT /api/todos/:id/toggle）
app.put('/api/todos/:id/toggle', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = readTodos();
    const index = data.todos.findIndex(t => t.id === id);
    
    if (index === -1) {
      return errorResponse(res, '待办事项不存在', null, 404);
    }
    
    const todo = data.todos[index];
    todo.completed = !todo.completed;
    todo.updatedAt = new Date().toISOString();
    
    if (!saveTodos(data)) {
      return errorResponse(res, '保存待办事项失败', null, 500);
    }
    
    const statusText = todo.completed ? '已标记为完成' : '已标记为未完成';
    successResponse(res, { todo }, `待办事项${statusText}`);
  } catch (error) {
    errorResponse(res, '切换待办事项状态失败', error, 500);
  }
});

// 删除待办事项
app.delete('/api/todos/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = readTodos();
    const index = data.todos.findIndex(t => t.id === id);
    
    if (index === -1) {
      return errorResponse(res, '待办事项不存在', null, 404);
    }
    
    const deletedTodo = data.todos.splice(index, 1)[0];
    
    if (!saveTodos(data)) {
      return errorResponse(res, '保存待办事项失败', null, 500);
    }
    
    successResponse(res, { deletedTodo, remaining: data.todos.length }, '删除待办事项成功');
  } catch (error) {
    errorResponse(res, '删除待办事项失败', error, 500);
  }
});

// 批量删除已完成的待办事项
app.delete('/api/todos/completed', (req, res) => {
  try {
    const data = readTodos();
    const completedCount = data.todos.filter(t => t.completed).length;
    data.todos = data.todos.filter(t => !t.completed);
    
    if (!saveTodos(data)) {
      return errorResponse(res, '保存待办事项失败', null, 500);
    }
    
    successResponse(
      res, 
      { deletedCount: completedCount, remaining: data.todos.length },
      `已删除 ${completedCount} 个已完成的待办事项`
    );
  } catch (error) {
    errorResponse(res, '批量删除待办事项失败', error, 500);
  }
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`\n========================================`);
  console.log(`  🚀 待办事项API服务器已启动`);
  console.log(`========================================`);
  console.log(`  访问地址: http://localhost:${PORT}`);
  console.log(`  数据文件: ${TODOS_FILE}`);
  console.log(`\n  API端点:`);
  console.log(`  ┌─────────────────────────────────────┐`);
  console.log(`  │  GET    /api/todos           - 获取所有待办事项`);
  console.log(`  │  GET    /api/todos/:id       - 获取单个待办事项`);
  console.log(`  │  POST   /api/todos           - 新增待办事项`);
  console.log(`  │  PUT    /api/todos/:id       - 更新待办事项`);
  console.log(`  │  PUT    /api/todos/:id/toggle- 切换完成状态`);
  console.log(`  │  DELETE /api/todos/:id       - 删除待办事项`);
  console.log(`  │  DELETE /api/todos/completed - 批量删除已完成`);
  console.log(`  └─────────────────────────────────────┘`);
  console.log(`\n  💡 数据已持久化到JSON文件，服务器重启后数据不会丢失`);
  console.log(`========================================\n`);
});