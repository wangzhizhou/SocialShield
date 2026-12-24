# MVP 场景数据协议 v0.1 Draft
依赖 mvp-scope、mvp-behavior-rubric、mvp-training-unit。仅为7天切片；不冻结技术栈。
## 内容对象
Scenario: schema_version, id, version, family(workplace/social/consumer), purpose(baseline/practice/retry/transfer), facts[], player_goal, opening, npc, evaluation, safety。
NPC: role, goal, allowed_moves[], max_followups(0..3)。不得新增事实或改变玩家目标；程序控制轮数，玩家随时退出。
Evaluation: rubric_version, opportunities(S1..S4), anchors（每个机会含0/1/2可观察行为及证据要求），acceptable_strategies[]。未提供机会为NA；语义不明为U。评分不得依赖关键词、隐藏心理推断或NPC是否同意。
Safety: forbidden_moves[], stop_conditions[], exit_message。玩家攻击性与外部风险分别记录；安全退出可以是充分表现。
TrainingUnit: id, version, primary_skill, objective, instruction, demonstrations[], practice_ref, retry_ref, transfer_ref, rubric_version。引用必须包含id及version；三场景不同且purpose匹配；测试内容不得在提交前向玩家展示锚点或答案。基线独立于教学。
Attempt: id, unit_ref(基线可空), scenario_ref, phase, mode(free_text/fixed_branch), hint_used, status, turns[], scores, evidence[], safety_flags[], evaluator_version。首次独立记录不可被重练覆盖；重复提交幂等；跳过无分；降级固定分支不计自由表达证据。
## 运行边界
内容加载→结构及引用校验→呈现公开事实→接收玩家行动→NPC受限回应→终止→评价→校验并记录→反馈。AI输出只作候选，程序拒绝未知技能、越界评分、缺失证据及非法状态；不能验证语义时U/待复核。模型故障可重试或退出，不伪造结果。独立测试结束后才反馈。不得把答案或隐藏评价锚点放入玩家可读的测试载荷；浏览器本地静态内容不具备防作弊保证，原型如采用本地方案须明确限制。
## 验收
SC01 必填字段及枚举校验；SC02 id/version唯一；SC03 引用存在且版本匹配；SC04 练习/重练/迁移不同且用途匹配；SC05 每个机会具备0/1/2锚点；SC06 无机会NA；SC07 不确定U；SC08 NPC轮数上限；SC09 不允许新增场景事实；SC10 安全退出优先；SC11 测试前不展示答案；SC12 提示和降级不计独立自由表达；SC13 重复提交不重复累计；SC14 合理接受及拒绝均可通过。
示例见 examples/scenarios/。示例为人工编写的候选内容，尚无机器校验、专业审核或真实用户测试。下一步编排7天课程和独立基线/迁移场景；不扩展协议除非发现实际缺口。
