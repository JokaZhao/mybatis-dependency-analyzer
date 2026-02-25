let currentDirectory = null;
let network = null;
let nodesDataset = null;
let edgesDataset = null;
let allNodes = [];
let allEdges = [];

const selectBtn = document.getElementById('selectBtn');
const searchInput = document.getElementById('searchInput');
const statsDiv = document.getElementById('stats');
const loadingDiv = document.getElementById('loading');
const loadingText = document.getElementById('loadingText');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const emptyState = document.getElementById('emptyState');
const reselectBtn = document.getElementById('reselectBtn');
const nodeInfoDiv = document.getElementById('nodeInfo');
const nodeDetailsDiv = document.getElementById('nodeDetails');
const fitBtn = document.getElementById('fitBtn');
const resetBtn = document.getElementById('resetBtn');
const hideOthersToggle = document.getElementById('hideOthersToggle');
const relatedList = document.getElementById('relatedList');
const relatedListContent = document.getElementById('relatedListContent');
const closeRelatedBtn = document.getElementById('closeRelatedBtn');

let currentFilter = 'all';

// 监听分析进度
window.electronAPI.onAnalysisProgress((event, data) => {
  if (data.progress !== undefined) {
    progressFill.style.width = data.progress + '%';
    progressText.textContent = data.progress + '%';
  }
  if (data.message) {
    loadingText.textContent = data.message;
  }
});

// 选择目录并自动开始分析
selectBtn.addEventListener('click', async () => {
  const directory = await window.electronAPI.selectDirectory();
  if (directory) {
    await analyzeDirectory(directory);
  }
});

// 重新选择目录
reselectBtn.addEventListener('click', async () => {
  const directory = await window.electronAPI.selectDirectory();
  if (directory) {
    await analyzeDirectory(directory);
  }
});

// 分析目录函数
async function analyzeDirectory(directory) {
  currentDirectory = directory;
  
  // 重置UI状态
  emptyState.style.display = 'none';
  loadingDiv.style.display = 'flex';
  nodeInfoDiv.style.display = 'none';
  relatedList.style.display = 'none';
  
  // 重置进度
  progressFill.style.width = '0%';
  progressText.textContent = '0%';
  loadingText.textContent = '正在扫描文件...';
  
  // 禁用控件
  searchInput.disabled = true;
  hideOthersToggle.disabled = true;
  fitBtn.disabled = true;
  resetBtn.disabled = true;
  
  // 更新统计信息为加载状态
  statsDiv.innerHTML = `
    <p><span class="stat-label">正在分析目录:</span></p>
    <div class="current-dir">${directory}</div>
    <p style="margin-top: 15px; color: #3498db;">⏳ 分析中...</p>
  `;
  
  try {
    const result = await window.electronAPI.analyzeDirectory(directory);
    
    // 检查错误
    if (result.error) {
      loadingDiv.style.display = 'none';
      emptyState.style.display = 'flex';
      
      statsDiv.innerHTML = `
        <p><span class="stat-label">已选择目录:</span></p>
        <div class="current-dir">${directory}</div>
        <p style="margin-top: 15px; color: #e74c3c;">✗ 未找到有效数据</p>
      `;
      return;
    }
    
    // 保存数据
    allNodes = result.nodes;
    allEdges = result.edges;
    
    // 更新统计信息
    statsDiv.innerHTML = `
      <p><span class="stat-label">扫描文件数:</span> ${result.stats.totalFiles}</p>
      <p><span class="stat-label">SQL定义数:</span> ${result.stats.totalDefinitions}</p>
      <p><span class="stat-label">引用关系数:</span> ${result.stats.totalReferences}</p>
      <p><span class="stat-label">节点总数:</span> ${result.nodes.length}</p>
      <p><span class="stat-label">边总数:</span> ${result.edges.length}</p>
      <div class="current-dir" style="margin-top: 15px;">${directory}</div>
    `;
    
    // 渲染图
    renderGraph(result.nodes, result.edges);
    
    // 启用控件
    searchInput.disabled = false;
    hideOthersToggle.disabled = false;
    fitBtn.disabled = false;
    resetBtn.disabled = false;
    
  } catch (error) {
    alert('分析失败: ' + error.message);
    console.error(error);
    
    statsDiv.innerHTML = `
      <p><span class="stat-label">已选择目录:</span></p>
      <div class="current-dir">${directory}</div>
      <p style="margin-top: 15px; color: #e74c3c;">✗ 分析失败</p>
    `;
  } finally {
    loadingDiv.style.display = 'none';
  }
}

// 适应视图
fitBtn.addEventListener('click', () => {
  if (network) {
    network.fit({ animation: { duration: 500, easingFunction: 'easeInOutQuad' } });
  }
});

// 重置高亮
resetBtn.addEventListener('click', () => {
  if (network && nodesDataset) {
    // 清空并重新添加所有数据
    nodesDataset.clear();
    edgesDataset.clear();
    nodesDataset.add(allNodes);
    edgesDataset.add(allEdges);
    
    searchInput.value = '';
    hideOthersToggle.checked = false;
    nodeInfoDiv.style.display = 'none';
    relatedList.style.display = 'none';
    currentFilter = 'all';
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-filter') === 'all');
    });
    network.fit({ animation: { duration: 500, easingFunction: 'easeInOutQuad' } });
  }
});

// 渲染图
function renderGraph(nodes, edges) {
  const container = document.getElementById('network');
  
  // 如果已存在network，先销毁
  if (network) {
    network.destroy();
    network = null;
  }
  
  nodesDataset = new vis.DataSet(nodes);
  edgesDataset = new vis.DataSet(edges);
  
  const data = {
    nodes: nodesDataset,
    edges: edgesDataset
  };
  
  const options = {
    nodes: {
      shape: 'dot',
      size: 16,
      font: {
        size: 12,
        color: '#333',
        face: 'Arial'
      },
      borderWidth: 2,
      shadow: false
    },
    edges: {
      width: 1.5,
      color: {
        color: '#848484',
        highlight: '#2196F3',
        hover: '#2196F3'
      },
      shadow: false,
      smooth: {
        enabled: false
      },
      arrows: {
        to: {
          enabled: true,
          scaleFactor: 0.5
        }
      }
    },
    groups: {
      definition: {
        color: {
          background: '#3498db',
          border: '#2980b9',
          highlight: {
            background: '#5dade2',
            border: '#2980b9'
          }
        },
        size: 18
      },
      statement: {
        color: {
          background: '#27ae60',
          border: '#229954',
          highlight: {
            background: '#52be80',
            border: '#229954'
          }
        },
        size: 14
      },
      undefined: {
        color: {
          background: '#e74c3c',
          border: '#c0392b',
          highlight: {
            background: '#ec7063',
            border: '#c0392b'
          }
        },
        size: 16
      }
    },
    physics: {
      enabled: true,
      stabilization: {
        enabled: true,
        iterations: 1000,
        updateInterval: 25,
        fit: true
      },
      barnesHut: {
        gravitationalConstant: -3000,
        centralGravity: 0.1,
        springLength: 200,
        springConstant: 0.02,
        damping: 0.5,
        avoidOverlap: 0.2
      },
      solver: 'barnesHut',
      timestep: 0.5,
      adaptiveTimestep: true
    },
    interaction: {
      hover: true,
      tooltipDelay: 200,
      hideEdgesOnDrag: true,
      hideEdgesOnZoom: false
    },
    layout: {
      improvedLayout: true,
      clusterThreshold: 150,
      hierarchical: false
    }
  };
  
  network = new vis.Network(container, data, options);
  
  // 稳定后停止物理模拟
  network.once('stabilizationIterationsDone', function() {
    network.setOptions({ physics: false });
  });
  
  // 点击节点显示详情和关联列表
  network.on('click', function(params) {
    if (params.nodes.length > 0) {
      const nodeId = params.nodes[0];
      showNodeDetails(nodeId);
      showRelatedList(nodeId);
    } else {
      nodeInfoDiv.style.display = 'none';
      relatedList.style.display = 'none';
    }
  });
  
  // 双击节点高亮相关节点
  network.on('doubleClick', function(params) {
    if (params.nodes.length > 0) {
      const nodeId = params.nodes[0];
      highlightConnectedNodes(nodeId);
    }
  });
}

// 显示关联节点列表
function showRelatedList(nodeId) {
  const node = allNodes.find(n => n.id === nodeId);
  if (!node) return;
  
  // 获取依赖关系
  const dependencies = allEdges.filter(e => e.from === nodeId); // 被引用
  const dependents = allEdges.filter(e => e.to === nodeId); // 引用其他
  
  // 构建关联节点列表
  const relatedNodes = [];
  
  dependencies.forEach(dep => {
    const targetNode = allNodes.find(n => n.id === dep.to);
    if (targetNode) {
      relatedNodes.push({
        type: 'dependency',
        node: targetNode,
        relation: '被引用',
        edge: dep
      });
    }
  });
  
  dependents.forEach(dep => {
    const sourceNode = allNodes.find(n => n.id === dep.from);
    if (sourceNode) {
      relatedNodes.push({
        type: 'dependent',
        node: sourceNode,
        relation: '引用',
        edge: dep
      });
    }
  });
  
  // 更新计数
  document.getElementById('countAll').textContent = relatedNodes.length;
  document.getElementById('countDep').textContent = dependencies.length;
  document.getElementById('countRef').textContent = dependents.length;
  
  // 渲染列表
  renderRelatedList(relatedNodes, nodeId);
  
  // 显示右侧面板
  relatedList.style.display = 'flex';
}

// 渲染关联列表
function renderRelatedList(relatedNodes, currentNodeId) {
  if (relatedNodes.length === 0) {
    relatedListContent.innerHTML = '<div class="no-data">暂无关联节点</div>';
    return;
  }
  
  // 根据过滤器筛选
  let filteredNodes = relatedNodes;
  if (currentFilter === 'dependencies') {
    filteredNodes = relatedNodes.filter(n => n.type === 'dependency');
  } else if (currentFilter === 'dependents') {
    filteredNodes = relatedNodes.filter(n => n.type === 'dependent');
  }
  
  if (filteredNodes.length === 0) {
    relatedListContent.innerHTML = '<div class="no-data">该类型无关联节点</div>';
    return;
  }
  
  // 按文件分组
  const groupedByFile = {};
  filteredNodes.forEach(item => {
    const file = item.node.file || '未知文件';
    if (!groupedByFile[file]) {
      groupedByFile[file] = [];
    }
    groupedByFile[file].push(item);
  });
  
  let html = '';
  
  Object.keys(groupedByFile).sort().forEach(file => {
    const items = groupedByFile[file];
    const fileName = file.split('/').pop();
    
    html += `<div class="file-group">`;
    html += `<div class="file-group-header" title="${file}">${fileName} (${items.length})</div>`;
    
    items.forEach(item => {
      const nodeTypeClass = item.node.group || 'statement';
      const relationType = item.type === 'dependency' ? '被引用' : '引用';
      const relationClass = item.type;
      
      html += `
        <div class="related-item" data-node-id="${item.node.id}">
          <span class="related-item-type ${relationClass}">${relationType}</span>
          <span class="related-item-type ${nodeTypeClass}">${nodeTypeClass === 'definition' ? 'SQL定义' : nodeTypeClass === 'statement' ? 'SQL语句' : '未定义'}</span>
          <div class="related-item-id">${item.node.label}</div>
          <div class="related-item-file" title="${file}">${file}</div>
        </div>
      `;
    });
    
    html += `</div>`;
  });
  
  relatedListContent.innerHTML = html;
  
  // 添加点击事件
  document.querySelectorAll('.related-item').forEach(item => {
    item.addEventListener('click', function() {
      const nodeId = this.getAttribute('data-node-id');
      
      // 移除之前的选中状态
      document.querySelectorAll('.related-item').forEach(i => i.classList.remove('selected'));
      this.classList.add('selected');
      
      // 聚焦到该节点
      network.focus(nodeId, {
        scale: 1.5,
        animation: {
          duration: 500,
          easingFunction: 'easeInOutQuad'
        }
      });
      
      // 高亮该节点
      network.selectNodes([nodeId]);
    });
  });
}

// 关闭关联列表
closeRelatedBtn.addEventListener('click', () => {
  relatedList.style.display = 'none';
});

// 切换过滤标签
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    
    currentFilter = this.getAttribute('data-filter');
    
    // 重新渲染列表
    const selectedNodes = network.getSelectedNodes();
    if (selectedNodes.length > 0) {
      showRelatedList(selectedNodes[0]);
    }
  });
});

// 显示节点详情
function showNodeDetails(nodeId) {
  const node = allNodes.find(n => n.id === nodeId);
  if (!node) return;
  
  // 统计依赖关系
  const dependencies = allEdges.filter(e => e.from === nodeId);
  const dependents = allEdges.filter(e => e.to === nodeId);
  
  let html = `
    <p><strong>ID:</strong> ${node.id}</p>
    <p><strong>类型:</strong> ${node.group}</p>
  `;
  
  if (node.file) {
    html += `<p><strong>文件:</strong> ${node.file}</p>`;
  }
  
  html += `
    <p><strong>被引用次数:</strong> ${dependencies.length}</p>
    <p><strong>引用其他:</strong> ${dependents.length}</p>
  `;
  
  if (dependencies.length > 0) {
    html += `<p style="margin-top: 10px;"><strong>被以下引用:</strong></p>`;
    html += '<ul style="margin-left: 20px; font-size: 12px;">';
    dependencies.slice(0, 10).forEach(dep => {
      const toNode = allNodes.find(n => n.id === dep.to);
      html += `<li>${toNode ? toNode.label : dep.to}</li>`;
    });
    if (dependencies.length > 10) {
      html += `<li>...还有 ${dependencies.length - 10} 个</li>`;
    }
    html += '</ul>';
  }
  
  nodeDetailsDiv.innerHTML = html;
  nodeInfoDiv.style.display = 'block';
}

// 高亮相关节点
function highlightConnectedNodes(nodeId) {
  const connectedNodes = new Set([nodeId]);
  const connectedEdges = [];
  
  // 找出所有直接连接的节点
  allEdges.forEach(edge => {
    if (edge.from === nodeId) {
      connectedNodes.add(edge.to);
      connectedEdges.push(edge);
    }
    if (edge.to === nodeId) {
      connectedNodes.add(edge.from);
      connectedEdges.push(edge);
    }
  });
  
  // 更新节点样式
  const updatedNodes = allNodes.map(node => {
    if (connectedNodes.has(node.id)) {
      return { ...node, opacity: 1 };
    } else {
      return { ...node, opacity: 0.15, color: { background: '#e0e0e0', border: '#bdbdbd' } };
    }
  });
  
  nodesDataset.update(updatedNodes);
  
  // 更新边样式
  const updatedEdges = allEdges.map(edge => {
    const isConnected = connectedEdges.some(ce => 
      ce.from === edge.from && ce.to === edge.to
    );
    if (isConnected) {
      return { ...edge, width: 3, color: { color: '#2196F3' } };
    } else {
      return { ...edge, width: 1, color: { color: '#e0e0e0' }, opacity: 0.15 };
    }
  });
  
  edgesDataset.update(updatedEdges);
  
  // 聚焦到这些节点
  network.fit({
    nodes: Array.from(connectedNodes),
    animation: {
      duration: 500,
      easingFunction: 'easeInOutQuad'
    }
  });
}

// 执行搜索逻辑
function performSearch() {
  const searchTerm = searchInput.value.toLowerCase();
  const hideOthers = hideOthersToggle.checked;
  
  if (!searchTerm) {
    // 恢复所有节点和边
    nodesDataset.clear();
    edgesDataset.clear();
    nodesDataset.add(allNodes);
    edgesDataset.add(allEdges);
    
    // 重新启用物理引擎进行布局
    network.setOptions({ physics: false });
    return;
  }
  
  // 过滤匹配的节点
  const matchedNodes = allNodes.filter(node => 
    node.id.toLowerCase().includes(searchTerm) || 
    node.label.toLowerCase().includes(searchTerm)
  );
  
  if (matchedNodes.length > 0) {
    const matchedIds = new Set(matchedNodes.map(n => n.id));
    
    if (hideOthers) {
      // 隐藏模式：只显示匹配的节点和相关的边
      const connectedNodeIds = new Set([...matchedIds]);
      const connectedEdges = [];
      
      // 找出与匹配节点相关的所有节点和边
      allEdges.forEach(edge => {
        if (matchedIds.has(edge.from) || matchedIds.has(edge.to)) {
          connectedNodeIds.add(edge.from);
          connectedNodeIds.add(edge.to);
          connectedEdges.push(edge);
        }
      });
      
      // 只更新需要显示的节点，重置尺寸
      const visibleNodes = allNodes
        .filter(node => connectedNodeIds.has(node.id))
        .map(node => {
          // 获取原始节点的基础尺寸
          const baseSize = node.group === 'definition' ? 18 : 
                          node.group === 'statement' ? 14 : 16;
          
          if (matchedIds.has(node.id)) {
            return { 
              ...node, 
              opacity: 1, 
              size: baseSize * 1.5,
              font: { size: 14, color: '#333' }
            };
          } else {
            return { 
              ...node, 
              opacity: 0.8,
              size: baseSize,
              font: { size: 12, color: '#555' }
            };
          }
        });
      
      // 过滤相关的边
      const visibleEdges = connectedEdges.map(edge => {
        if (matchedIds.has(edge.from) || matchedIds.has(edge.to)) {
          return { ...edge, width: 2, opacity: 1 };
        } else {
          return { ...edge, width: 1.5, opacity: 0.6 };
        }
      });
      
      // 清空并重新添加节点
      nodesDataset.clear();
      edgesDataset.clear();
      nodesDataset.add(visibleNodes);
      edgesDataset.add(visibleEdges);
      
      // 启用物理引擎重新布局
      network.setOptions({ 
        physics: {
          enabled: true,
          stabilization: {
            enabled: true,
            iterations: 500,
            updateInterval: 25,
            fit: true
          },
          barnesHut: {
            gravitationalConstant: -2000,
            centralGravity: 0.3,
            springLength: 150,
            springConstant: 0.04,
            damping: 0.6,
            avoidOverlap: 0.5
          }
        }
      });
      
      // 等待稳定后停止物理引擎
      network.once('stabilizationIterationsDone', function() {
        network.setOptions({ physics: false });
        
        // 稳定后自动适应视图
        setTimeout(() => {
          network.fit({
            nodes: Array.from(matchedIds),
            animation: {
              duration: 500,
              easingFunction: 'easeInOutQuad'
            }
          });
        }, 100);
      });
      
    } else {
      // 高亮模式：显示所有节点，但降低无关节点的透明度
      const updatedNodes = allNodes.map(node => {
        const baseSize = node.group === 'definition' ? 18 : 
                        node.group === 'statement' ? 14 : 16;
        
        if (matchedIds.has(node.id)) {
          return { 
            ...node, 
            opacity: 1, 
            size: baseSize * 1.3,
            font: { size: 14, color: '#333' }
          };
        } else {
          return { 
            ...node, 
            opacity: 0.15, 
            color: { background: '#e0e0e0', border: '#bdbdbd' },
            size: baseSize,
            font: { size: 10, color: '#999' }
          };
        }
      });
      
      // 高亮相关的边
      const updatedEdges = allEdges.map(edge => {
        if (matchedIds.has(edge.from) || matchedIds.has(edge.to)) {
          return { ...edge, width: 2, opacity: 1 };
        } else {
          return { ...edge, opacity: 0.1, color: { color: '#e0e0e0' } };
        }
      });
      
      nodesDataset.update(updatedNodes);
      edgesDataset.update(updatedEdges);
      
      // 聚焦到匹配的节点
      network.fit({
        nodes: Array.from(matchedIds),
        animation: {
          duration: 500,
          easingFunction: 'easeInOutQuad'
        }
      });
    }
  }
}

// 搜索功能
let searchTimeout;
searchInput.addEventListener('input', (e) => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(performSearch, 300);
});

// 开关切换时重新执行搜索
hideOthersToggle.addEventListener('change', () => {
  if (searchInput.value) {
    performSearch();
  }
});
