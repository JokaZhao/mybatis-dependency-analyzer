# MyBatis 依赖分析器

MyBatis XML文件中`<sql>`和`<include>`依赖关系的可视化分析工具。

## 功能特性

- 扫描指定目录下所有MyBatis XML文件
- 解析`<sql>`定义和`<include>`引用关系
- 可视化展示依赖关系图
- 搜索和高亮功能
- 节点详情查看
- 影响范围分析

## 安装依赖

```bash
npm install
```

## 启动应用

```bash
npm start
```

## 打包应用

### macOS
```bash
# 首先确保已安装依赖
npm install

# 打包 macOS 应用
npm run build:mac
```

打包完成后，会在 `dist/` 目录生成：
- `MyBatis依赖分析器-1.0.0.dmg` - 安装镜像文件
- `MyBatis依赖分析器-1.0.0-mac.zip` - 应用压缩包

双击 `.dmg` 文件安装，或解压 `.zip` 直接运行。

### Windows
```bash
npm run build:win
```

### Linux
```bash
npm run build:linux
```

## 使用说明

1. 点击"选择项目目录"按钮,选择包含MyBatis XML文件的项目目录
2. 点击"开始分析"按钮,开始扫描和分析
3. 在图中查看依赖关系:
   - 蓝色节点: `<sql>`定义
   - 绿色节点: SQL语句(select/insert/update/delete)
   - 红色节点: 未定义的引用
4. 单击节点查看详情
5. 双击节点高亮相关依赖
6. 使用搜索框快速定位节点
