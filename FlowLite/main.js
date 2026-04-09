const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// 响应式画布尺寸
canvas.width = window.innerWidth - 440;
canvas.height = window.innerHeight;

let nodeId = 0;

//引擎
class Engine {
  constructor() {
    this.nodes = [];
    this.edges = [];
  }

  addNode(n) { this.nodes.push(n); }
  addEdge(e) { this.edges.push(e); }

  render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    //背景网格绘制
    ctx.save();
    ctx.strokeStyle = "#f5f5f5";
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 20) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
    }
    for (let i = 0; i < canvas.height; i += 20) {
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
    }
    ctx.restore();

    this.edges.forEach(e => e.render(ctx));
    this.nodes.forEach(n => n.render(ctx));

    //临时连线预览
    if (tempLine && startAnchor) {
      const p1 = startAnchor.node.getAnchors()[startAnchor.key];
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(tempLine.x, tempLine.y);
      ctx.strokeStyle = "rgba(24, 144, 255, 0.6)";
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    requestAnimationFrame(() => this.render());
  }
}

const engine = new Engine();

//基础节点
class BaseNode {
  constructor(x, y, text) {
    this.id = nodeId++;
    this.x = x;
    this.y = y;
    this.width = 120;
    this.height = 60;
    this.text = text;
    this.selected = false;
  }

  drawText(ctx) {
    ctx.fillStyle = "#333";
    ctx.font = "14px Microsoft YaHei";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.text, this.x + this.width / 2, this.y + this.height / 2);
  }

  getAnchors() {
    return {
      top: { x: this.x + this.width / 2, y: this.y },
      bottom: { x: this.x + this.width / 2, y: this.y + this.height },
      left: { x: this.x, y: this.y + this.height / 2 },
      right: { x: this.x + this.width, y: this.y + this.height / 2 }
    };
  }

  renderAnchors(ctx) {
    if (!this.selected) return;
    Object.values(this.getAnchors()).forEach(p => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#1890ff";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }

  hitTest(x, y) {
    return x >= this.x && x <= this.x + this.width &&
           y >= this.y && y <= this.y + this.height;
  }
}

class ProcessNode extends BaseNode {
  render(ctx) {
    ctx.save();
    if (this.selected) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = "rgba(24, 144, 255, 0.3)";
    }
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = this.selected ? "#1890ff" : "#dcdfe6";
    ctx.lineWidth = 2;
    ctx.fillRect(this.x, this.y, this.width, this.height);
    ctx.strokeRect(this.x, this.y, this.width, this.height);
    ctx.restore();
    this.drawText(ctx);
    this.renderAnchors(ctx);
  }
}

class StartNode extends BaseNode {
  render(ctx) {
    const x = this.x, y = this.y, w = this.width, h = this.height, r = 30;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = "#f6ffed";
    ctx.fill();
    ctx.strokeStyle = this.selected ? "#1890ff" : "#b7eb8f";
    ctx.lineWidth = 2;
    ctx.stroke();
    this.drawText(ctx);
    this.renderAnchors(ctx);
  }
}

class DecisionNode extends BaseNode {
  render(ctx) {
    ctx.beginPath();
    ctx.moveTo(this.x + this.width / 2, this.y);
    ctx.lineTo(this.x + this.width, this.y + this.height / 2);
    ctx.lineTo(this.x + this.width / 2, this.y + this.height);
    ctx.lineTo(this.x, this.y + this.height / 2);
    ctx.closePath();
    ctx.fillStyle = "#fffbe6";
    ctx.fill();
    ctx.strokeStyle = this.selected ? "#1890ff" : "#ffe58f";
    ctx.lineWidth = 2;
    ctx.stroke();
    this.drawText(ctx);
    this.renderAnchors(ctx);
  }
  hitTest(x, y) {
    const cx = this.x + this.width / 2, cy = this.y + this.height / 2;
    const dx = Math.abs(x - cx) / (this.width / 2);
    const dy = Math.abs(y - cy) / (this.height / 2);
    return (dx + dy) <= 1;
  }
}

//连线逻辑
class Connection {
  constructor(fromNode, fromKey, toNode, toKey) {
    this.fromNode = fromNode;
    this.fromKey = fromKey;
    this.toNode = toNode;
    this.toKey = toKey;
  }

  getControlPoints(p1, p2) {
    const offset = Math.max(Math.abs(p1.x - p2.x) / 2, 60);
    let cp1 = { x: p1.x, y: p1.y }, cp2 = { x: p2.x, y: p2.y };
    if (this.fromKey === 'left') cp1.x -= offset;
    else if (this.fromKey === 'right') cp1.x += offset;
    else if (this.fromKey === 'top') cp1.y -= offset;
    else if (this.fromKey === 'bottom') cp1.y += offset;
    if (this.toKey === 'left') cp2.x -= offset;
    else if (this.toKey === 'right') cp2.x += offset;
    else if (this.toKey === 'top') cp2.y -= offset;
    else if (this.toKey === 'bottom') cp2.y += offset;
    return { cp1, cp2 };
  }

  render(ctx) {
    const p1 = this.fromNode.getAnchors()[this.fromKey];
    const p2 = this.toNode.getAnchors()[this.toKey];
    const { cp1, cp2 } = this.getControlPoints(p1, p2);

    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.bezierCurveTo(cp1.x, cp1.y, cp2.x, cp2.y, p2.x, p2.y);
    ctx.strokeStyle = (this === selectedEdge) ? "#ff4d4f" : "#909399";
    ctx.lineWidth = (this === selectedEdge) ? 3 : 2;
    ctx.stroke();
    this.drawArrow(ctx, cp2.x, cp2.y, p2.x, p2.y);
  }

  drawArrow(ctx, cx, cy, x2, y2) {
    const angle = Math.atan2(y2 - cy, x2 - cx);
    const headlen = 10;
    ctx.save();
    ctx.beginPath();
    ctx.translate(x2, y2);
    ctx.rotate(angle);
    ctx.moveTo(0, 0);
    ctx.lineTo(-headlen, -headlen / 1.5);
    ctx.moveTo(0, 0);
    ctx.lineTo(-headlen, headlen / 1.5);
    ctx.stroke();
    ctx.restore();
  }

  hitTest(mx, my) {
    const p1 = this.fromNode.getAnchors()[this.fromKey];
    const p2 = this.toNode.getAnchors()[this.toKey];
    const { cp1, cp2 } = this.getControlPoints(p1, p2);
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = Math.pow(1 - t, 3) * p1.x + 3 * Math.pow(1 - t, 2) * t * cp1.x + 3 * (1 - t) * Math.pow(t, 2) * cp2.x + Math.pow(t, 3) * p2.x;
      const cy = Math.pow(1 - t, 3) * p1.y + 3 * Math.pow(1 - t, 2) * t * cp1.y + 3 * (1 - t) * Math.pow(t, 2) * cp2.y + Math.pow(t, 3) * p2.y;
      if (Math.hypot(mx - cx, my - cy) < 8) return true;
    }
    return false;
  }
}

//核心交互逻辑(解决点击竞争Bug)
let draggingNode = null;
let selectedNode = null;
let selectedEdge = null;
let startAnchor = null;
let tempLine = null;
let dragOffset = { x: 0, y: 0 };

canvas.addEventListener("mousedown", e => {
  const x = e.offsetX, y = e.offsetY;
  
  //临时保存之前的选中，用于判断是否重设面板
  const lastSelectedNode = selectedNode;

  // 1. 最高优先级：检测是否点击了锚点
  for (let n of engine.nodes) {
    const anchors = n.getAnchors();
    for (let [key, p] of Object.entries(anchors)) {
      if (Math.hypot(x - p.x, y - p.y) < 12) { //扩大判定半径，操作更顺滑
        startAnchor = { node: n, key: key };
        selectedNode = n; //连线时顺便选中该节点
        n.selected = true;
        //点中了锚点，清空其他选中并退出判定
        selectedEdge = null;
        engine.nodes.forEach(other => { if(other !== n) other.selected = false; });
        return; 
      }
    }
  }

  // 2. 第二优先级：检测是否点击了已有连线
  selectedEdge = null;
  for (let i = engine.edges.length - 1; i >= 0; i--) {
    if (engine.edges[i].hitTest(x, y)) {
      selectedEdge = engine.edges[i];
      selectedNode = null;
      engine.nodes.forEach(n => n.selected = false);
      return; 
    }
  }

  // 3. 第三优先级：检测是否点击了节点主体
  selectedNode = null;
  engine.nodes.forEach(n => {
    n.selected = false;
    if (n.hitTest(x, y)) {
      selectedNode = n;
      n.selected = true;
      draggingNode = n;
      dragOffset.x = x - n.x;
      dragOffset.y = y - n.y;
    }
  });

  //更新属性面板
  document.getElementById("nodeText").value = selectedNode ? selectedNode.text : "";
});

canvas.addEventListener("mousemove", e => {
  const x = e.offsetX, y = e.offsetY;
  if (startAnchor) tempLine = { x, y };
  else if (draggingNode) {
    draggingNode.x = x - dragOffset.x;
    draggingNode.y = y - dragOffset.y;
  }
});

canvas.addEventListener("mouseup", e => {
  if (startAnchor) {
    engine.nodes.forEach(n => {
      Object.entries(n.getAnchors()).forEach(([k, p]) => {
        if (Math.hypot(e.offsetX - p.x, e.offsetY - p.y) < 15) {
          if (n !== startAnchor.node) {
            engine.addEdge(new Connection(startAnchor.node, startAnchor.key, n, k));
          }
        }
      });
    });
  }
  draggingNode = null;
  startAnchor = null;
  tempLine = null;
});

//辅助功能
document.querySelectorAll(".tool").forEach(tool => {
  tool.addEventListener("dragstart", e => e.dataTransfer.setData("type", tool.dataset.type));
});

canvas.addEventListener("dragover", e => e.preventDefault());
canvas.addEventListener("drop", e => {
  const type = e.dataTransfer.getData("type");
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left - 60;
  const y = e.clientY - rect.top - 30;
  let node;
  if (type === "start") node = new StartNode(x, y, "开始");
  else if (type === "process") node = new ProcessNode(x, y, "步骤");
  else if (type === "decision") node = new DecisionNode(x, y, "判断");
  if (node) engine.addNode(node);
});

document.getElementById("nodeText").oninput = e => { if (selectedNode) selectedNode.text = e.target.value; };

function deleteSelected() {
  if (selectedNode) {
    engine.edges = engine.edges.filter(e => e.fromNode !== selectedNode && e.toNode !== selectedNode);
    engine.nodes = engine.nodes.filter(n => n !== selectedNode);
    selectedNode = null;
  }
  if (selectedEdge) {
    engine.edges = engine.edges.filter(e => e !== selectedEdge);
    selectedEdge = null;
  }
}

document.addEventListener("keydown", e => { if (e.key === "Delete") deleteSelected(); });

function validate() {
  const inD = {}, outD = {};
  engine.nodes.forEach(n => { inD[n.id] = 0; outD[n.id] = 0; });
  engine.edges.forEach(e => { outD[e.fromNode.id]++; inD[e.toNode.id]++; });
  let isolated = engine.nodes.filter(n => inD[n.id] === 0 && outD[n.id] === 0);
  if (isolated.length > 0) alert(`检测到孤立节点: ${isolated.map(n=>n.text).join(", ")}`);
  else alert("流程校验通过！");
}

function save() {
  const data = {
    nodes: engine.nodes.map(n => ({ id: n.id, x: n.x, y: n.y, text: n.text, type: n.constructor.name })),
    edges: engine.edges.map(e => ({ fromId: e.fromNode.id, fromKey: e.fromKey, toId: e.toNode.id, toKey: e.toKey }))
  };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: "application/json"}));
  link.download = "flowlite.json";
  link.click();
}

function load(json) {
  const data = JSON.parse(json);
  engine.nodes = []; engine.edges = [];
  const map = {};
  data.nodes.forEach(n => {
    let node;
    if (n.type === "StartNode") node = new StartNode(n.x, n.y, n.text);
    else if (n.type === "DecisionNode") node = new DecisionNode(n.x, n.y, n.text);
    else node = new ProcessNode(n.x, n.y, n.text);
    node.id = n.id;
    map[node.id] = node;
    engine.addNode(node);
    nodeId = Math.max(nodeId, n.id + 1);
  });
  data.edges.forEach(e => {
    if (map[e.fromId] && map[e.toId]) engine.addEdge(new Connection(map[e.fromId], e.fromKey, map[e.toId], e.toKey));
  });
}

function exportImage() {
  const link = document.createElement("a");
  link.download = "Flowlite_chart.png";
  link.href = canvas.toDataURL();
  link.click();
}

window.flow = { save, load, validate, exportImage, deleteSelected };
engine.render();