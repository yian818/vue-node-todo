const express = require('express');
const cors = require('cors');
const app = express();
const PORT = 3000;

// 中间件
app.use(cors());
app.use(express.json());

// 内存存储待办事项
let todos = [
  { id: 1, text: '学习Vue.js', completed: false },
  { id: 2, text: '开发待办应用', completed: true }
];
let nextId = 3;

// 获取所有待办事项
app.get('/api/todos', (req, res) => {
  res.json(todos);
});

// 新增待办事项
app.post('/api/todos', (req, res) => {
  const { text } = req.body;
  if (!text || text.trim() === '') {
    return res.status(400).json({ error: '待办事项内容不能为空' });
  }
  
  const newTodo = {
    id: nextId++,
    text: text.trim(),
    completed: false
  };
  
  todos.push(newTodo);
  res.status(201).json(newTodo);
});

// 删除待办事项
app.delete('/api/todos/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = todos.findIndex(todo => todo.id === id);
  
  if (index === -1) {
    return res.status(404).json({ error: '待办事项不存在' });
  }
  
  todos.splice(index, 1);
  res.status(204).send();
});

// 切换待办事项完成状态
app.put('/api/todos/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const todo = todos.find(todo => todo.id === id);
  
  if (!todo) {
    return res.status(404).json({ error: '待办事项不存在' });
  }
  
  todo.completed = !todo.completed;
  res.json(todo);
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`待办事项API服务器运行在 http://localhost:${PORT}`);
  console.log(`API端点：`);
  console.log(`  GET    /api/todos     - 获取所有待办事项`);
  console.log(`  POST   /api/todos     - 新增待办事项`);
  console.log(`  DELETE /api/todos/:id - 删除待办事项`);
  console.log(`  PUT    /api/todos/:id - 切换完成状态`);
});