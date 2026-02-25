const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs').promises;
const { XMLParser } = require('fast-xml-parser');

// 设置应用名称（必须在 app.whenReady 之前调用）
app.setName('MyBatis依赖分析器');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'MyBatis依赖分析器',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// 选择目录
ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

// 扫描目录中的XML文件
async function scanXmlFiles(directory) {
  const xmlFiles = [];
  
  async function scan(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        await scan(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.xml')) {
        xmlFiles.push(fullPath);
      }
    }
  }
  
  await scan(directory);
  return xmlFiles;
}

// 解析单个XML文件
async function parseXmlFile(filePath) {
  const content = await fs.readFile(filePath, 'utf-8');
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_'
  });
  
  try {
    const result = parser.parse(content);
    return result;
  } catch (error) {
    console.error(`Error parsing ${filePath}:`, error);
    return null;
  }
}

// 提取SQL定义和引用
function extractDependencies(xmlData, filePath) {
  const sqlDefinitions = [];
  const sqlReferences = [];
  
  if (!xmlData || !xmlData.mapper) {
    return { sqlDefinitions, sqlReferences };
  }
  
  const mapper = xmlData.mapper;
  const namespace = mapper['@_namespace'] || 'unknown';
  
  // 提取<sql>定义
  if (mapper.sql) {
    const sqlElements = Array.isArray(mapper.sql) ? mapper.sql : [mapper.sql];
    sqlElements.forEach(sql => {
      const id = sql['@_id'];
      if (id) {
        sqlDefinitions.push({
          id: `${namespace}.${id}`,
          namespace,
          sqlId: id,
          file: filePath
        });
      }
    });
  }
  
  // 提取<include>引用
  function findIncludes(obj, parentType = 'unknown', parentId = 'unknown') {
    if (!obj || typeof obj !== 'object') return;
    
    if (obj.include) {
      const includes = Array.isArray(obj.include) ? obj.include : [obj.include];
      includes.forEach(inc => {
        const refid = inc['@_refid'];
        if (refid) {
          sqlReferences.push({
            from: `${namespace}.${parentId}`,
            to: refid.includes('.') ? refid : `${namespace}.${refid}`,
            file: filePath,
            parentType,
            parentId
          });
        }
      });
    }
    
    // 递归查找所有元素
    Object.keys(obj).forEach(key => {
      if (key === 'select' || key === 'insert' || key === 'update' || key === 'delete') {
        const statements = Array.isArray(obj[key]) ? obj[key] : [obj[key]];
        statements.forEach(stmt => {
          const stmtId = stmt['@_id'] || 'anonymous';
          findIncludes(stmt, key, stmtId);
        });
      } else if (key === 'sql') {
        const sqls = Array.isArray(obj[key]) ? obj[key] : [obj[key]];
        sqls.forEach(sql => {
          const sqlId = sql['@_id'] || 'anonymous';
          findIncludes(sql, 'sql', sqlId);
        });
      } else if (typeof obj[key] === 'object') {
        findIncludes(obj[key], parentType, parentId);
      }
    });
  }
  
  findIncludes(mapper);
  
  return { sqlDefinitions, sqlReferences };
}

// 分析目录
ipcMain.handle('analyze-directory', async (event, directory) => {
  try {
    // 扫描所有XML文件
    event.sender.send('analysis-progress', { stage: 'scanning', progress: 0, message: '正在扫描XML文件...' });
    const xmlFiles = await scanXmlFiles(directory);
    
    if (xmlFiles.length === 0) {
      return { error: 'NO_XML_FILES', message: '未找到任何XML文件' };
    }
    
    event.sender.send('analysis-progress', { stage: 'parsing', progress: 10, message: `找到 ${xmlFiles.length} 个XML文件，开始解析...` });
    
    const allDefinitions = [];
    const allReferences = [];
    
    // 解析每个文件
    for (let i = 0; i < xmlFiles.length; i++) {
      const filePath = xmlFiles[i];
      const progress = 10 + Math.floor((i / xmlFiles.length) * 70);
      event.sender.send('analysis-progress', { 
        stage: 'parsing', 
        progress, 
        message: `解析中... (${i + 1}/${xmlFiles.length})` 
      });
      
      const xmlData = await parseXmlFile(filePath);
      if (xmlData) {
        const { sqlDefinitions, sqlReferences } = extractDependencies(xmlData, filePath);
        allDefinitions.push(...sqlDefinitions);
        allReferences.push(...sqlReferences);
      }
    }
    
    // 检查是否有SQL定义或引用
    if (allDefinitions.length === 0 && allReferences.length === 0) {
      return { error: 'NO_MYBATIS_DATA', message: '未找到MyBatis的<sql>定义或<include>引用' };
    }
    
    event.sender.send('analysis-progress', { stage: 'building', progress: 85, message: '构建依赖图...' });
    
    // 构建依赖图
    const nodes = [];
    const edges = [];
    const definitionMap = new Map();
    
    // 添加定义节点
    allDefinitions.forEach(def => {
      definitionMap.set(def.id, def);
      nodes.push({
        id: def.id,
        label: def.sqlId,
        title: `${def.id}\n文件: ${def.file}`,
        group: 'definition',
        file: def.file
      });
    });
    
    // 添加引用边
    allReferences.forEach(ref => {
      edges.push({
        from: ref.to,
        to: ref.from,
        arrows: 'to',
        title: `${ref.parentType}: ${ref.parentId}\n文件: ${ref.file}`,
        file: ref.file
      });
      
      // 如果引用的目标不存在,创建一个未定义节点
      if (!definitionMap.has(ref.to)) {
        if (!nodes.find(n => n.id === ref.to)) {
          nodes.push({
            id: ref.to,
            label: ref.to,
            title: `未定义的SQL片段\n被引用于: ${ref.file}`,
            group: 'undefined',
            file: ''
          });
        }
      }
      
      // 如果引用来源不在节点中,添加它
      if (!nodes.find(n => n.id === ref.from)) {
        nodes.push({
          id: ref.from,
          label: ref.parentId,
          title: `${ref.parentType}: ${ref.from}\n文件: ${ref.file}`,
          group: 'statement',
          file: ref.file
        });
      }
    });
    
    event.sender.send('analysis-progress', { stage: 'complete', progress: 100, message: '分析完成！' });
    
    return {
      nodes,
      edges,
      stats: {
        totalFiles: xmlFiles.length,
        totalDefinitions: allDefinitions.length,
        totalReferences: allReferences.length
      }
    };
  } catch (error) {
    console.error('Analysis error:', error);
    return { error: 'ANALYSIS_ERROR', message: error.message };
  }
});
