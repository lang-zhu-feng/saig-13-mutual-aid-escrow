# 能力、依赖与数据来源

本题使用本地确定性规则。无本地或在线大模型、无推理服务、无 API 密钥、无模型许可或权重下载项，不需要安装模型，断网时仍可在运行中的本机服务结算。交接事实由双方及独立复核员判断。没有向 DeepSeek 或其他平台发送账户、订单、位置、申诉或流水。

- Node.js 24（验证版本 v24.22.3），使用内置 http、crypto、sqlite。运行依赖仅 Node。官方安装包 https://nodejs.org/dist/v24.22.3/ ，源码及许可 https://github.com/nodejs/node/blob/v24.22.3/LICENSE 。Node 主体 MIT，捆绑组件按各自条款。SQLite 为公有领域，https://sqlite.org/copyright.html 。
- 地图由 map.js 在本机绘制 WGS84 经纬网，少量手工武汉地标及河道仅作概略方位参考。无在线底图、外部地理查询、导航或模型推理。比例尺为按中心纬度折算的近似东西向地表距离。设备定位由用户显式触发浏览器接口，浏览器及操作系统权限由本人控制。定位失败可手动选点或只填文字。
- 仅复测使用 Playwright 1.62.1 和 Windows Edge。Playwright 源码及 Apache-2.0 许可见 https://github.com/microsoft/playwright 。本地测试依赖安装在 node_modules。Edge 由用户自行安装。仅录制用 FFmpeg，官方项目 https://ffmpeg.org/ ，许可取决于构建，未随工程附带二进制。未安装也能正常运行本题。
