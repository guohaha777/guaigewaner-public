// 全游戏不变的底色：阴影茄紫、亮部暖白。每一章只换主色和点缀色。
export const PAL = {
  ink: '#33203a',        // 茄紫，暗部和文字
  plum: '#2a1a2e',
  night: '#1d141f',      // 加载页和最深处
  ivory: '#f5efe1',      // 骨白，亮部和纸
  ivoryDim: '#e6dcc8',
  cinnabar: '#b8452f',   // 朱砂，极少量点缀
  amber: '#f0a45a',
  celadon: '#a8d8c6',
  teal: '#1f5b5a',
  jade: '#3f6a5a',
  sage: '#86a48a',
};

// 字体。现在用系统自带的；定稿时内嵌一套字，把名字放在最前面即可。
//   FONT       界面和标题：宋体一路（端正、有刻本的味道）。第一个是内嵌的思源宋体子集（assets/fonts，开源 OFL），手机上没有宋体也一样
//   FONT_HAND  手写的东西：红姐的字条、石头上刻的村名，用楷体
export const FONT = '"Noto Serif SC Embedded","Songti SC","STSong","Source Han Serif SC","Noto Serif CJK SC","Noto Serif SC","SimSun",serif';
//   FONT_SANS  小字、系列名：细黑体（干净，疏排起来有设计感）
export const FONT_SANS = '"PingFang SC","Hiragino Sans GB","Source Han Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
export const FONT_HAND = '"LXGW WenKai","Kaiti SC","STKaiti","KaiTi","Songti SC","Noto Serif CJK SC",serif';
