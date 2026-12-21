# Vercel AI Chatbot 来源说明

本目录中的开源界面组件来自 Vercel 的 vercel/ai-chatbot 项目。

- 来源仓库 https://github.com/vercel/ai-chatbot
- 本地来源 G:\Development\Temp\open-source\chatbot-main
- 许可证 Apache License 2.0
- 许可证全文见同目录 LICENSE

当前 Jiebanren 只保留业务接口所需的薄适配层。聊天布局、消息、会话容器、建议按钮、输入框、登录表单、输入框和按钮的组件契约均依据上游开源组件整理。模型请求仍然发送到 Jiebanren 现有的 /api/space/dialogue，前端不会编造模型回复。
