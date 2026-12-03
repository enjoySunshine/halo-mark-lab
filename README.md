halo-mark-lab

npm test

## 灯位单

灯位经度 3.2、纬度 50.6，用 `index.js` 的 buffer 铺三圈（0.2 度、10 公里、10 英里；10000 米与 10 公里同一圈），每圈 33 个点。

- `灯位单.md` —— 三圈第 1、9、17、25 个点（正东、正南、正西、正北），坐标保留完整浮点原值
- `灯位单.json` —— 同内容机器可读数据（别名 `lamp-sheet.md` / `lamp-sheet.json`）
- `lamp-sheet.js` —— 用本仓库 buffer 重新生成并断言底稿中的全部浮点关系

重新生成并核对：

```
npm run lamp-sheet
```
