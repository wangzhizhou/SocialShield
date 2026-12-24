# MVP TDD v0.1 Draft
范围：7天、5单元、23场景、4技能；依赖GDD、rubric、training-unit、scenario-contract及内容审查。仅内部原型。
## 技术决策候选
React/TypeScript/Vite，CSS静态2D，单Worker服务+Static Assets+D1，DeepSeek服务端适配器，Vitest/Playwright/GitHub Actions。新Cloudflare项目使用cf CLI；实际版本、地区可达性、价格及绑定限制在部署前核验。不创建云资源。Zod为结构定义单一来源，导出JSON Schema并验证一致性，不维护两套手写规则。
## 模块
src/web：大厅、场景、复盘、报告；src/core：纯函数状态转换、内容校验、局部后果、评分校验、成长计算；src/server：API、会话、存储、AI适配器；content：服务端作者数据；tests：fixture、集成、浏览器。单仓单应用，无微服务、队列、向量库或Agent框架。
## 权威状态
服务端持有 session、chapter、unit、phase、attempt、revision；客户端只展示公开投影。命令带 command_id 和 expected_revision；唯一约束及条件更新原子提交，重复命令返回原结果，冲突返回最新状态。外部模型调用不置于数据库事务内；先持久化待处理命令，再调用，按revision条件提交结果；退出/删除后迟到结果不得恢复记录。失败保留输入，允许重试或跳过；重试可能重复模型费用但不重复成绩。暂停恢复原阶段。独立测评批次全部提交或跳过后才公开反馈。
## 内容与NPC
现有23场景在实现第一步迁移为公开事实、私有可披露事实(id, text, allowed_trigger)、允许动作枚举及固定回应模板；S1五个场景重点迁移，保持内容范围。模型只提出 intent、fact_ids、move_id；程序校验并以预设事实/模板生成回应，禁止模型自由新增事实。未知意图可请求中性澄清或标U；S4开场后仅玩家安全行动或跳过，无NPC追问。局部后果由程序依据合法动作生成，不预测现实结果。练习可选提示，独立测试仅自由表达及中性退出；安全行动与跳过明确分开。
## API
POST /api/session 创建匿名会话；GET /api/state 公开投影；POST /api/command {command_id,expected_revision,type,payload}（开始、提交、提示、继续、暂停、恢复、退出、跳过、重试）；GET /api/report；DELETE /api/session。会话随机高熵令牌，服务端仅存摘要，HttpOnly Secure SameSite cookie；同源与Origin检查、请求限额、所有记录按会话授权。内部试点入口受访问控制；无账号系统。静态包不含私有事实、评分锚点、测评答案；API按阶段投影，禁止提前读取未来测评结果。公开GitHub内容可被主动查阅，因此不是防作弊考试。
## 数据
sessions(id,token_hash,revision,state,expires_at); attempts(id,session_id,scenario_id/version,unit_id/version,phase,mode,hint_used,status,turns,scores,evidence,safety_flags,evaluator_version); commands(session_id,command_id,status,result,revision)。主外键及唯一约束；成长从有效attempt推导，不独立累计。删除会话级联清理应用记录；清除cookie；日志不存对话，备份及供应商保留政策需核验，不承诺即时彻底删除外部副本。候选30天到期清理；内部试点前实现并验证。禁止真实身份输入，明确模型供应商处理及同意；未核验跨境与隐私要求前不开放真实用户。
## AI契约
interpret(input,public_context,allowed_actions) -> 候选意图/事实ID/动作ID；evaluate(transcript,rubric,opportunities) -> 每技能0/1/2/NA/U、turn_id与原文证据、理由、安全标记；coach(validated_evidence) -> 一个改进动作及示范。模型无工具、无数据库权限、无密钥上下文；玩家文字视为不可信数据。结构校验、证据原文匹配、机会与安全规则由程序执行；语义仍可能错误，未验证评分仅候选，U待复核；人工双评后才用于效果研究。固定分支仅练习降级，不计自由表达。候选单次超时15秒、最多一次显式重试、输入1000字、每会话调用预算配置；超限不扣分。
## 验证
CI：类型检查、内容schema/引用/公开投影、纯函数测试、模拟AI集成、Playwright手机桌面流程。覆盖既有C/TU/SC/GD共52项规范案例，映射到实际测试并报告未覆盖项；不以数量代替通过。额外重点：并发提交、迟到模型响应、跨会话访问、删除、提示泄露、注入、U、S4退出。真实模型单独可选测试，不在公共PR暴露密钥。
## 实现顺序
P0-A 内容迁移+纯引擎+fixture；P0-B Day2完整纵向切片（开发测试可直接进入，正式流程必须D1先行）；P0-C 真实AI适配与错误恢复；P0-D 七章及报告；P0-E 隔离部署与安全/可用性验证。先用占位美术。内部原型通过后才考虑专业审核和用户试点，不提前实现28天。
