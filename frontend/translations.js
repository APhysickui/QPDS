export const translations = {
    en: {
        title: 'QPDS',
        subtitle: 'Quantitative Poker Decision System',
        beginner: {
            title: 'Quick Start Guide',
            step1: 'Pick your two cards from the spread. Switch suits with the four suit symbols.',
            step2: 'Analyze immediately, or continue picking three, four or five community cards.',
            step3: 'Select a card on the table to replace it. Use the backspace button to undo.',
            step4: 'The default is one opponent with a random hand. Select the opponent count to change it.',
            step5: 'To compare betting actions, choose Compare actions and enter the pot and call amount.',
            keys: 'Tab to the suits or deck. Use the arrow keys to move and Enter to pick. Backspace undoes a pick. Escape cancels an edit.'
        },
        lesson: {
            heading: 'No-Limit Texas Hold\'em Essentials',
            goal: {
                title: 'The Goal',
                copy: 'Win chips either by showing the strongest five-card hand at showdown or by making everyone else fold.'
            },
            structure: {
                title: 'Hand Structure',
                copy: 'Two private cards per player, blinds create the pot, and up to four betting rounds across flop, turn, and river community cards.'
            },
            position: {
                title: 'Position & Information',
                copy: 'Button acts last post-flop and has the most information; blinds must act first on later streets.'
            },
            strategy: {
                title: 'Quant Thinking',
                copy: 'Equity, pot odds, and your risk slider drive disciplined, data-backed decisions.'
            },
            cheatsheet: {
                title: 'Quick Ringside Cheatsheet',
                preflop: 'Preflop Riff',
                preflop1: 'Button: open 3x with wider range, steal blinds aggressively.',
                preflop2: 'Early position: premium pairs + strong suited connectors only.',
                preflop3: 'Compare your equity with the cost of calling divided by the pot after calling.',
                flop: 'Flop Reading',
                flop1: 'Dry boards: continue betting with middle pairs to deny equity.',
                flop2: 'Wet boards: protect your made hands, size down to control pot.',
                flop3: 'Strong draws: count outs ×4 to estimate hit probability.',
                turn: 'Turn Decisions',
                turn1: 'SPR < 1.5: strong hands can commit stacks.',
                turn2: 'Facing raises: reassess range advantage before stacking off.',
                turn3: 'Compare both outcomes of a semi-bluff, including the equity retained when called.',
                river: 'River Execution',
                river1: 'Value bets: only if worse hands can call you.',
                river2: 'Bluffs: tell a coherent story and block villain’s top combos.',
                river3: 'Missed draws: balance fold equity vs showdown value.'
            }
        },
        state: {
            heading: 'Game State',
            hero: 'Your Hole Cards',
            board: 'Community Cards',
        },
        streets: {
            PREFLOP: 'Preflop',
            FLOP: 'Flop',
            TURN: 'Turn',
            RIVER: 'River'
        },
        fields: {
            pot: 'Pot Size',
            toCall: 'Bet to Call',
            heroStack: 'Your Stack',
            villainStack: 'Villain Stack',
            numOpponents: 'Opponents',
            position: 'Your Position',
            villainRange: 'Villain Range'
        },
        positionHelp: {
            headsUp: 'Heads-up: the dealer is also the small blind. The button alternates every hand.',
            standard: '{players}-handed: after the dealer come SB and BB; the button moves one seat every hand.'
        },
        summary: {
            items: {
                pot: 'Pot Size',
                toCall: 'Bet to Call',
                heroStack: 'Your Stack',
                villainStack: 'Villain Stack',
                street: 'Street',
                position: 'Position',
                numOpponents: 'Opponents',
                risk: 'Risk Preference',
                opponentModel: 'Opponent Read'
            }
        },
        placeholders: {
            pot: 'e.g. 100',
            toCall: 'e.g. 20',
            heroStack: 'e.g. 500',
            villainStack: 'e.g. 500',
            villainRange: 'AA,KK,QQ,AKs'
        },
        risk: {
            conservative: 'Conservative',
            aggressive: 'Aggressive'
        },
        buttons: {
            equity: 'Equity Only',
            opponentConfig: 'Opponent Model',
            skip: 'Skip to game input'
        },
        opponent: {
            heading: 'Opponent Model',
            calloutHint: 'Adjust tendencies and recalculate to see the effect.',
            aggression: {
                label: 'Aggression',
                low: 'Passive',
                high: 'Hyper aggressive'
            },
            tightness: {
                label: 'Opening Range',
                wide: 'Loose',
                narrow: 'Tight'
            },
            bluff: {
                label: 'Bluff Frequency',
                low: 'Rare',
                high: 'Frequent'
            },
            confidence: {
                label: 'Table Confidence',
                low: 'Hesitant',
                high: 'Confident'
            },
            tilt: {
                label: 'Emotional Tilt',
                calm: 'Composed',
                hot: 'Near tilt'
            },
            bet: {
                label: 'Latest bet % of pot',
                placeholder: 'e.g. 70'
            },
            action: {
                label: 'Latest action',
                bet: 'Bet',
                raise: 'Raise',
                call: 'Call',
                check: 'Check',
                amount: 'Action amount',
                pot: 'Pot before action'
            },
            notes: {
                label: 'Notes',
                placeholder: 'e.g. C-bets flop, tight river calls'
            },
            insights: {
                aggression: 'Aggression Index',
                betting: 'Betting Pressure',
                psychology: 'Psychological Pressure',
                range: 'Range Advantage'
            }
        },
        status: {
            apiLabel: 'API',
            checking: 'checking…',
            connected: 'online',
            failed: 'unreachable'
        },
        analysis: {
            stage: 'Stage',
            risk: 'Risk Preference',
            cards: 'Table Cards',
            hero: 'Hero Cards',
            board: 'Board',
            opponent: 'Opponent Insights',
        },
        analysisModal: {
            summaryTitle: 'Input Overview',
            strategyTitle: 'Strategy Breakdown',
            opponentTitle: 'Opponent Insights'
        },
        prompts: {
            apiBaseInvalid: 'Please enter a valid http(s) URL.',
        },
        deck: {
            heading: 'Card ranks'
        },
        loading: 'Analyzing your hand…',
        result: {
            action: 'Recommended Action',
            confidence: 'Decision Stability',
            ev: 'Estimated EV',
            breakEven: 'Break-even Equity',
            model: 'Strategy Model',
            approximation: 'Range-based approximation',
            approximationNote: 'Weights reflect risk-adjusted EV under these assumptions. They are not solved playing frequencies.',
            assumptions: 'Model Assumptions & Limits',
            assumptionItems: [
                'Opponent cards follow the selected range, or a uniform random range when empty.',
                'Bet sizes are abstracted rather than solved over the full game tree.',
                'Fold equity and future betting are heuristic estimates.',
                'This is not an exact Nash-equilibrium solution.'
            ]
        },
        factors: {
            heading: 'Key Factors',
            names: {
                equity: 'Equity',
                pot_odds: 'Pot Odds',
                hand_strength: 'Hand Strength',
                position_factor: 'Position',
                stack_to_pot_ratio: 'SPR',
                opponent_aggression: 'Opponent Aggression',
                opponent_tightness: 'Opponent Tightness',
                betting_pressure: 'Betting Pressure',
                board_pressure: 'Board Pressure',
                range_advantage: 'Range Advantage',
                psychological_pressure: 'Psychological Pressure',
                bluff_tendency: 'Bluff Tendency',
                fold_equity: 'Fold Equity',
                outs: 'Outs',
                board_wetness: 'Board Texture',
                effective_stack: 'Effective Stack',
                draw_probability: 'Draw Probability',
                implied_odds: 'Implied Odds',
                pot_commitment: 'Pot Commitment'
            }
        },
        opponentModal: {
            title: 'Opponent Modelling',
            apply: 'Apply Settings',
            cancel: 'Cancel'
        },
        errors: {
            missingCards: 'Please select two unique hole cards before running an analysis.',
            boardRequirement: 'Please provide the correct number of community cards for the selected street.'
        },
        manual: {
            title: 'Texas Hold\'em Game Manual',
            basicRules: 'Basic Rules',
            basicRulesText: 'Texas Hold\'em is a popular poker variant where each player receives 2 hole cards and combines them with 5 community cards to form the best possible 5-card hand.',
            gameFlow: 'Game Flow',
            preflop: 'Pre-flop',
            preflopDesc: 'Each player receives 2 hole cards, decide to call, raise or fold based on hand strength',
            flop: 'Flop',
            flopDesc: 'First 3 community cards are dealt, new betting round begins',
            turn: 'Turn',
            turnDesc: '4th community card is dealt, continue betting',
            river: 'River',
            riverDesc: '5th community card is dealt, final betting round',
            showdown: 'Showdown',
            showdownDesc: 'Compare hand rankings, highest hand wins',
            handRankings: 'Hand Rankings (High to Low)',
            royalFlush: 'Royal Flush',
            straightFlush: 'Straight Flush',
            fourOfKind: 'Four of a Kind',
            fullHouse: 'Full House',
            flush: 'Flush',
            straight: 'Straight',
            threeOfKind: 'Three of a Kind',
            twoPair: 'Two Pair',
            onePair: 'One Pair',
            highCard: 'High Card',
            keyConcepts: 'Key Concepts',
            potOdds: 'Pot Odds',
            potOddsDesc: 'The call threshold is the amount to call divided by the pot after calling, before future bets or rake.',
            impliedOdds: 'Implied Odds',
            impliedOddsDesc: 'Considering potential future winnings',
            position: 'Position',
            positionDesc: 'Relative to dealer button, later position has information advantage',
            spr: 'Stack-to-Pot Ratio (SPR)',
            sprDesc: 'Effective stack divided by pot size',
            draws: 'Draws',
            drawsDesc: 'Hands that need specific cards to improve',
            positions: 'Position Guide',
            positionsIntro: 'In Texas Hold\'em, your position relative to the dealer button determines action order and is crucial for strategy:',
            orbitTitle: 'How one orbit works',
            orbit1: 'Find the dealer button D first. It moves one seat in the dealing direction after every hand.',
            orbit2: 'The next two seats are SB and BB. The first seat after the big blind is UTG and acts first preflop.',
            orbit3: 'Counting backward from the button gives CO, HJ, then LJ. Short-handed tables omit the farther positions.',
            orbit4: 'One orbit means everyone serves as dealer once; the same player changes position every hand.',
            orbit5: 'Heads-up is the exception: the dealer is also the small blind, acting first preflop and last post-flop.',
            earlyPositions: 'Early Position - Act First',
            utg: 'UTG (Under the Gun)',
            utgDesc: 'First to act preflop, least information, need strongest hands',
            utg1: 'UTG+1',
            utg1Desc: 'Second position to act, still need strong hands',
            utg2: 'UTG+2',
            utg2Desc: 'Can slightly widen hand requirements',
            middlePositions: 'Middle Position',
            mp1: 'MP1 (Middle Position 1)',
            mp1Desc: 'Can play more marginal hands',
            mp2: 'MP2 (Middle Position 2)',
            mp2Desc: 'Position starts becoming favorable',
            mp3: 'MP3 (Middle Position 3)',
            mp3Desc: 'Approaching late position advantages',
            latePositions: 'Late Position - Information Advantage',
            lj: 'LJ (Lojack)',
            ljDesc: 'Can observe early position actions before deciding',
            hj: 'HJ (Hijack)',
            hjDesc: 'Very favorable position, can steal blinds',
            co: 'CO (Cutoff)',
            coDesc: 'Second best position after button',
            btn: 'BTN (Button)',
            btnDesc: 'Always acts last post-flop, best position',
            blindPositions: 'Blind Positions',
            sb: 'SB (Small Blind)',
            sbDesc: 'Acts first post-flop, worst position but half big blind invested',
            bb: 'BB (Big Blind)',
            bbDesc: 'Acts last preflop, second post-flop',
            positionStrategy: 'Position Strategy Tips',
            tip1: 'Early position needs stronger starting hands as many players act after you',
            tip2: 'Late position can play more speculative hands, observe opponents first',
            tip3: 'Button is most profitable position, can raise and steal with wider range',
            tip4: 'Blind positions are disadvantaged post-flop but consider pot odds with investment',
            strategies: 'Common Strategy Concepts',
            tag: 'Tight-Aggressive (TAG)',
            tagDesc: 'Play strong hands aggressively',
            lag: 'Loose-Aggressive (LAG)',
            lagDesc: 'Play more hands aggressively',
            valueBet: 'Value Bet',
            valueBetDesc: 'Bet strong hands for value',
            bluff: 'Bluff',
            bluffDesc: 'Bet weak hands to make opponents fold',
            semiBluff: 'Semi-bluff',
            semiBluffDesc: 'Bet drawing hands that can improve or make opponents fold',
            startingHands: 'Starting Hands Guide',
            startingHandsIntro: 'As a beginner, stick to these strong hands to avoid complex decisions:',
            premiumHands: 'Premium Hands (Play from any position)',
            strongHands: 'Strong Hands (Play from middle/late position)',
            speculativeHands: 'Speculative Hands (Late position only)',
            handTips: '“s” indicates suited cards and “o” indicates different suits. A later position allows a wider opening range.'
        }
    },
    zh: {
        title: 'QPDS',
        subtitle: '量化德州扑克决策辅助系统',
        beginner: {
            title: '新手快速入门',
            step1: '直接点击两张底牌。需要换花色时，点选下方的花色符号。',
            step2: '选好底牌就能分析，也可以接着选三、四或五张公共牌。',
            step3: '点桌上的牌可以换牌，按退格键可以撤销上一步。',
            step4: '默认与一位随机对手比较。点对手一栏可以更改人数与范围。',
            step5: '想知道该不该跟注，点「查看行动建议」填写底池和跟注额。',
            keys: '用 Tab 在花色和牌面间切换，方向键移动，回车选牌，退格撤销，Esc 取消修改。'
        },
        lesson: {
            heading: '无限注德州扑克：规则速览',
            goal: {
                title: '核心目标',
                copy: '通过摊牌拿下最大牌力，或迫使所有对手弃牌，赢取底池筹码。'
            },
            structure: {
                title: '完整流程',
                copy: '每位玩家起手两张底牌，盲注注入底池，公共牌依次翻牌圈、转牌圈、河牌圈亮出，最多四轮下注。'
            },
            position: {
                title: '位置与信息',
                copy: '按钮位翻牌后最后行动，信息优势最大；盲注位置翻牌后需要优先行动。'
            },
            strategy: {
                title: '量化思维',
                copy: '权益、底池赔率、风险偏好共同驱动理性决策，保持纪律避免情绪波动。'
            },
            cheatsheet: {
                title: '牌桌速查宝典',
                preflop: '翻前口令',
                preflop1: '按钮位开局 3 倍盲注，用宽范围偷盲',
                preflop2: '前位紧凶：仅顶级对子 + 强同花连牌',
                preflop3: '大盲防守时，把权益与跟注额占跟注后底池的比例作比较。',
                flop: '翻牌读牌',
                flop1: '干燥牌面：中等对子可持续下注压榨超对',
                flop2: '湿润牌面：优先保护成手，适度缩小下注尺度',
                flop3: '中顺/同花听牌：补牌数 ×4 ≈ 翻牌后命中率',
                turn: '转牌决策',
                turn1: 'SPR < 1.5：强牌可直接推满投入',
                turn2: '遭遇加注：判断范围优势是否反转',
                turn3: '评估半诈唬时，分别考虑对手弃牌和跟注后的收益。',
                river: '河牌执行',
                river1: '价值下注：确保更弱的牌愿意跟注',
                river2: '精准诈唬：讲出强牌故事并阻断对手顶牌',
                river3: '错过听牌：衡量弃牌率和摊牌价值再决定'
            }
        },
        state: {
            heading: '牌局设置',
            hero: '你的底牌',
            board: '公共牌',
        },
        streets: {
            PREFLOP: '翻前',
            FLOP: '翻牌',
            TURN: '转牌',
            RIVER: '河牌'
        },
        fields: {
            pot: '底池大小',
            toCall: '需要跟注',
            heroStack: '你的筹码',
            villainStack: '对手筹码',
            numOpponents: '在局对手数',
            position: '你的位置',
            villainRange: '对手范围'
        },
        positionHelp: {
            headsUp: '两人桌：庄家同时是小盲；每局结束后庄家按钮换到另一人。',
            standard: '{players} 人桌：庄家后依次是小盲、大盲；每局结束按钮顺移一位。'
        },
        summary: {
            items: {
                pot: '底池大小',
                toCall: '跟注金额',
                heroStack: '你的筹码',
                villainStack: '对手筹码',
                street: '当前阶段',
                position: '你的位置',
                numOpponents: '在局对手',
                risk: '风险偏好',
                opponentModel: '对手画像'
            }
        },
        placeholders: {
            pot: '例如 100',
            toCall: '例如 20',
            heroStack: '例如 500',
            villainStack: '例如 500',
            villainRange: 'AA,KK,QQ,AKs'
        },
        risk: {
            conservative: '保守',
            aggressive: '激进'
        },
        buttons: {
            equity: '仅计算权益',
            opponentConfig: '配置对手画像',
            skip: '跳到牌局输入'
        },
        opponent: {
            heading: '对手建模',
            calloutHint: '设置对手倾向，重新分析后查看影响。',
            aggression: {
                label: '激进程度',
                low: '偏被动',
                high: '超激进'
            },
            tightness: {
                label: '起手范围',
                wide: '宽松',
                narrow: '紧实'
            },
            bluff: {
                label: '诈唬频率',
                low: '罕见',
                high: '频繁'
            },
            confidence: {
                label: '桌面自信',
                low: '犹豫',
                high: '自信'
            },
            tilt: {
                label: '情绪波动',
                calm: '冷静',
                hot: '接近失控'
            },
            bet: {
                label: '最近下注占底池%',
                placeholder: '例如 70'
            },
            action: {
                label: '最近动作',
                bet: '下注',
                raise: '加注',
                call: '跟注',
                check: '过牌',
                amount: '动作金额',
                pot: '行动前底池'
            },
            notes: {
                label: '额外备注',
                placeholder: '例如：翻牌圈持续下注，河牌趋于紧凶'
            },
            insights: {
                aggression: '激进指数',
                betting: '下注压力',
                psychology: '心理压强',
                range: '范围优势'
            }
        },
        status: {
            apiLabel: '后端',
            checking: '检测中…',
            connected: '已连接',
            failed: '无法连接'
        },
        analysis: {
            stage: '当前阶段',
            risk: '风险偏好',
            cards: '牌面概览',
            hero: '你的底牌',
            board: '公共牌',
            opponent: '对手画像',
        },
        analysisModal: {
            summaryTitle: '当前输入概览',
            strategyTitle: '策略解读',
            opponentTitle: '对手画像洞察'
        },
        prompts: {
            apiBaseInvalid: '请输入合法的 http(s) 地址。',
        },
        deck: {
            heading: '牌面点数'
        },
        loading: '正在分析手牌…',
        result: {
            action: '推荐行动',
            confidence: '建议稳定性',
            ev: '估算 EV',
            breakEven: '盈亏平衡权益',
            model: '策略模型',
            approximation: '范围假设下的近似策略',
            approximationNote: '动作权重来自风险调整后的 EV，仅用于比较当前假设下的选择。',
            assumptions: '模型假设与边界',
            assumptionItems: [
                '对手底牌服从所填范围；留空时按均匀随机底牌处理。',
                '下注尺度经过抽象，并未遍历完整博弈树。',
                '弃牌率与未来下注来自启发式估计。',
                '结果不是精确纳什均衡解。'
            ]
        },
        factors: {
            heading: '关键因子',
            names: {
                equity: '底池权益',
                pot_odds: '底池赔率',
                hand_strength: '牌力评分',
                position_factor: '位置优势',
                stack_to_pot_ratio: 'SPR',
                opponent_aggression: '对手激进度',
                opponent_tightness: '对手紧凶度',
                betting_pressure: '下注压力',
                board_pressure: '牌面压力',
                range_advantage: '范围优势',
                psychological_pressure: '心理压强',
                bluff_tendency: '诈唬倾向',
                fold_equity: '弃牌率',
                outs: '补牌数',
                board_wetness: '公共牌协调度',
                effective_stack: '有效筹码',
                draw_probability: '听牌命中率',
                implied_odds: '隐含赔率',
                pot_commitment: '底池投入度'
            }
        },
        opponentModal: {
            title: '对手画像配置',
            apply: '应用设置',
            cancel: '取消'
        },
        errors: {
            missingCards: '请先选择两张唯一底牌，再进行分析。',
            boardRequirement: '当前阶段需要匹配数量的公共牌，请补全或调整阶段。'
        },
        manual: {
            title: '德州扑克游戏手册',
            basicRules: '基本规则',
            basicRulesText: '德州扑克（Texas Hold\'em）是一种流行的扑克变体，每位玩家发2张底牌，通过与5张公共牌结合组成最佳的5张牌型。',
            gameFlow: '游戏流程',
            preflop: '翻前（Pre-flop）',
            preflopDesc: '每位玩家获得2张底牌，根据牌力决定跟注、加注或弃牌',
            flop: '翻牌（Flop）',
            flopDesc: '发出前3张公共牌，进行新一轮下注',
            turn: '转牌（Turn）',
            turnDesc: '发出第4张公共牌，继续下注',
            river: '河牌（River）',
            riverDesc: '发出第5张公共牌，最后一轮下注',
            showdown: '摊牌（Showdown）',
            showdownDesc: '比较牌型大小，最大牌型获胜',
            handRankings: '牌型排名（从大到小）',
            royalFlush: '皇家同花顺',
            straightFlush: '同花顺',
            fourOfKind: '四条',
            fullHouse: '葫芦',
            flush: '同花',
            straight: '顺子',
            threeOfKind: '三条',
            twoPair: '两对',
            onePair: '一对',
            highCard: '高牌',
            keyConcepts: '关键概念',
            potOdds: '底池赔率（Pot Odds）',
            potOddsDesc: '跟注所需权益等于跟注额除以跟注后的总底池，忽略后续投入和抽水。',
            impliedOdds: '隐含赔率（Implied Odds）',
            impliedOddsDesc: '考虑后续可能赢得筹码的赔率',
            position: '位置（Position）',
            positionDesc: '相对于庄家位置，后位置有信息优势',
            spr: '筹码-底池比（SPR）',
            sprDesc: '有效筹码除以底池大小',
            draws: '听牌（Draw）',
            drawsDesc: '需要特定牌才能成牌的牌型',
            positions: '位置详解',
            positionsIntro: '在德州扑克中，你相对于庄家按钮的位置决定了行动顺序，是影响策略的关键因素：',
            orbitTitle: '先看懂一圈怎么轮',
            orbit1: '先找庄家按钮 D；它不是固定玩家，每局结束后按发牌方向移动一位。',
            orbit2: '按钮后的两位依次是小盲 SB、大盲 BB；大盲后的第一位是翻前最先行动的 UTG。',
            orbit3: '从按钮往前倒数依次是 CO、HJ、LJ；人数少时，较远的位置名称会自然消失。',
            orbit4: '平常说“坐一圈”，就是让每个人各当一次庄家；同一个玩家每局的位置都会变化。',
            orbit5: '两人单挑是例外：庄家同时是小盲，翻前先行动、翻后后行动。',
            earlyPositions: '前位（Early Position）- 最先行动',
            utg: 'UTG（枪口位）',
            utgDesc: '翻前第一个行动，信息最少，需要最强的牌',
            utg1: 'UTG+1',
            utg1Desc: '第二个行动位置，仍然需要较强手牌',
            utg2: 'UTG+2',
            utg2Desc: '可以略微放宽手牌要求',
            middlePositions: '中位（Middle Position）',
            mp1: 'MP1（中间位1）',
            mp1Desc: '可以玩更多边际手牌',
            mp2: 'MP2（中间位2）',
            mp2Desc: '位置开始变得有利',
            mp3: 'MP3（中间位3）',
            mp3Desc: '接近晚位的优势',
            latePositions: '后位（Late Position）- 信息优势',
            lj: 'LJ（劫匪位）',
            ljDesc: '可以观察前面玩家行动后决策',
            hj: 'HJ（劫持位）',
            hjDesc: '非常有利的位置，可以偷盲',
            co: 'CO（截断位）',
            coDesc: '仅次于按钮位的优势位置',
            btn: 'BTN（按钮位）',
            btnDesc: '翻后永远最后行动，最佳位置',
            blindPositions: '盲注位（Blind Positions）',
            sb: 'SB（小盲位）',
            sbDesc: '翻后第一个行动，位置最差但已投入一半大盲',
            bb: 'BB（大盲位）',
            bbDesc: '翻前最后行动，翻后第二个行动',
            positionStrategy: '位置策略要点',
            tip1: '前位需要更强的起手牌，因为后面还有很多玩家要行动',
            tip2: '后位可以玩更多投机性手牌，观察对手行动后再决策',
            tip3: '按钮位是最有利位置，可以用更宽的范围加注和偷盲',
            tip4: '盲注位置翻后不利，但翻前已有投入要考虑底池赔率',
            strategies: '常用策略概念',
            tag: '紧凶（TAG）',
            tagDesc: '只玩强牌但玩得激进',
            lag: '松凶（LAG）',
            lagDesc: '玩较多牌型且激进下注',
            valueBet: '价值下注',
            valueBetDesc: '有强牌时下注获取价值',
            bluff: '诈唬（Bluff）',
            bluffDesc: '用弱牌下注迫使对手弃牌',
            semiBluff: '半诈唬',
            semiBluffDesc: '用听牌下注，既可能成牌也可能让对手弃牌',
            startingHands: '新手起手牌建议',
            startingHandsIntro: '作为新手，建议只玩以下强牌，避免复杂决策：',
            premiumHands: '顶级强牌（任何位置都可以玩）',
            strongHands: '强牌（中后位可以玩）',
            speculativeHands: '投机牌（仅后位考虑）',
            handTips: '“s” 表示同花色，“o” 表示不同花色。前位的起手牌范围通常较紧，后位可适当放宽。'
        }
    }
};

translations.zh.design = {learn: '快速入门与牌桌速查', poker: '前往 DPoker ↗'};
translations.en.design = {learn: 'Getting started & quick reference', poker: 'Open DPoker ↗'};
translations.zh.studio = {
    home: 'QPDS 首页', nav: '主导航', close: '关闭', analysis: '分析结果',
    continuing: '面对加注的跟注范围（可选）', continuingHint: '如 QQ+, AKs',
    method: '权益计算方式', auto: '自动选择', exact: '精确枚举', sample: '蒙特卡罗模拟', budget: '模拟次数',
    autoHint: '单挑时优先枚举可控规模的局面，其他情况使用模拟。',
    exactHint: '枚举所有合法组合和后续公共牌，仅限单挑翻牌、转牌或河牌。',
    sampleHint: '相同输入可重复模拟。增加样本可减小抽样误差。',
    sampleOnly: '翻前或多人局面使用模拟。精确枚举适用于单挑翻牌及之后。',
    timeout: '计算超时，请减少模拟次数或稍后重试。',
    chips: '请检查筹码数值，金额须在 0 到 10 亿之间，最多两位小数。',
    call: '跟注金额不能大于你的剩余筹码。',
    empty: '你的筹码已用完，请选择仅计算权益。',
    error: '分析未完成，请检查输入后重试。'
};
translations.en.studio = {
    home: 'QPDS home', nav: 'Main navigation', close: 'Close', analysis: 'Analysis results',
    continuing: 'Calls a raise (optional)', continuingHint: 'e.g. QQ+, AKs',
    method: 'Equity method', auto: 'Automatic', exact: 'Exact enumeration', sample: 'Monte Carlo', budget: 'Simulation samples',
    autoHint: 'Enumerate small heads-up spots and simulate larger ones.',
    exactHint: 'All legal holdings and runouts. Available heads-up from the flop.',
    sampleHint: 'Reproducible for the same inputs. More samples reduce sampling error.',
    sampleOnly: 'Preflop and multiway spots use simulation. Exact mode starts on the flop, heads-up.',
    timeout: 'Analysis timed out. Try fewer samples or retry later.',
    chips: 'Check chip amounts. Use 0 to 1 billion, with up to two decimal places.',
    call: 'The call amount exceeds the chips you have left.',
    empty: 'No chips left to act. Choose Equity Only.',
    error: 'Could not complete the analysis. Check the inputs and try again.'
};
translations.zh.review = {
    editor: '对手范围编辑器', gridHint: '上方同花，下方不同花，对角线是对子。可用方向键移动，空格切换。支持 ATs+、A2s-A5s、AdKh，留空表示随机。',
    clear: '清空范围', practice: '复盘与练习', import: '导入 DPoker 手牌记录',
    privacy: '原文件只在本机读取。点击分析时，仅发送选中局面的参数，不包含备注、他人底牌或后续公共牌。',
    decision: '你的决策点', prev: '← 上一步', next: '下一步 →', restore: '还原这一步',
    manual: '已转为手动练习。可还原决策点并恢复当时的下注限制。',
    edit: '可以修改范围来比较结果。修改牌面或筹码会转为手动练习。',
    sidePot: '此局面涉及边池，仅支持摊牌权益分析。', truncated: '原记录只保留了前 128 次行动。',
    size: '手牌文件不能超过 1 MB。', examples: '典型练习',
    aces: '翻前 · AA 对抗 KK', draw: '翻牌 · 同时听顺子和同花', quads: '河牌 · 公共四条与踢脚牌',
    turn: '转牌 · 加注后谁会跟注', split: '河牌 · 三人平分皇家同花顺',
    name: '给局面起个名字', save: '保存局面', saved: '已保存的局面', load: '载入', delete: '删除',
    local: '仅保存在当前浏览器，最多保留最近 20 个局面。', unavailable: '浏览器存储不可用，未更改本地记录。',
    limits: '下注限制（可选）', invested: '本街已经投入', minRaise: '最小完整加注增量', unknown: '未知时留空', canRaise: '允许加注'
};
translations.en.review = {
    editor: 'Opponent range editor', gridHint: 'Suited above the diagonal, offsuit below, pairs on it. Move with arrows and toggle with Space. Try ATs+, A2s-A5s or AdKh. Empty means random.',
    clear: 'Clear ranges', practice: 'Review & practice', import: 'Import a DPoker hand',
    privacy: 'The file stays on this device. Analysis sends only the selected situation, excluding notes, other players’ cards and later board cards.',
    decision: 'Your decision point', prev: '← Previous', next: 'Next →', restore: 'Restore step',
    manual: 'Manual practice. Restore the recorded step to recover its betting limits.',
    edit: 'Change ranges to compare results. Editing cards or stacks switches to manual practice.',
    sidePot: 'Side pot detected. Only showdown equity is available.', truncated: ' Only the first 128 actions were recorded.',
    size: 'Hand files must be 1 MB or smaller.', examples: 'Practice examples',
    aces: 'Preflop · AA versus KK', draw: 'Flop · Flush and straight combo draw', quads: 'River · Board quads and kickers',
    turn: 'Turn · Who calls a raise?', split: 'River · Three-way royal flush chop',
    name: 'Name this situation', save: 'Save', saved: 'Saved situations', load: 'Load', delete: 'Delete',
    local: 'This browser keeps the 20 most recent situations.', unavailable: 'Browser storage unavailable. Your saved list has not changed.',
    limits: 'Betting limits (optional)', invested: 'Already bet this street', minRaise: 'Minimum full raise increment', unknown: 'Leave blank if unknown', canRaise: 'Raising allowed'
};

translations.zh.table = {
    selectFlop: '请依次选出三张翻牌。', selectNext: '请选择下一张公共牌。',
    start: '选两张底牌', hole: '底牌已选好', board: '公共牌', replace: '更换手牌', cancelEdit: '取消修改',
    one: '再选一张', first: '点选牌面，下方切换花色。', second: '换个花色，就能选对子。',
    ready: '可直接分析，或再选三张翻牌。', flop: '可直接分析，或再选一张转牌。',
    turn: '已到转牌，可再选一张河牌。', river: '点已选的牌可更换。',
    library: '手牌库', guide: '手册', preferences: '设置', example: '看一手示例',
    suits: '花色', undo: '撤销上一步', new: '重新开始', analyze: '分析手牌',
    addBoard: '添加公共牌', addTurn: '添加转牌', addRiver: '添加河牌',
    edit: '修改牌面', summary: '局面详情', explain: '建议依据', profile: '对手画像',
    bet: '查看行动建议', reprice: '调整下注', cancel: '取消', betTitle: '行动建议',
    priceIntro: '确认当前底池和跟注额，就能比较不同打法。', compare: '分析行动', done: '完成',
    stacks: '筹码与位置', conditions: '对手设置', responses: '对手画像与跟注范围', more: '增加对手', fewer: '减少对手',
    connection: '分析服务地址', useDefault: '使用默认地址', motion: '界面动效',
    trust: '分析时会发送选中的牌面和必要参数。请只使用信任的服务。',
    detailsMap: '动作比较与下一张牌', details: '查看动作比较', turnMap: '查看转牌权益图', riverMap: '查看河牌权益图'
};
translations.en.table = {
    selectFlop: 'Pick three cards for the flop.', selectNext: 'Pick the next community card.',
    start: 'Pick two cards', hole: 'Your hand', board: 'The board', replace: 'Swap a card', cancelEdit: 'Cancel edit',
    one: 'One more card', first: 'Tap a card. Switch suits below.', second: 'Change suits for a pocket pair.',
    ready: 'Keep picking to add the flop.', flop: 'The flop is set. Analyze now or pick a turn card.',
    turn: 'Analyze the turn or add a river card.', river: 'Board complete. Select a card on the table to change it.',
    library: 'Hands', guide: 'Guide', preferences: 'Settings', example: 'Try an example',
    suits: 'Suit', undo: 'Undo last change', new: 'New hand', analyze: 'Analyze hand',
    addBoard: 'Add the flop', addTurn: 'Add the turn', addRiver: 'Add the river',
    edit: 'Edit cards', summary: 'Hand details', explain: 'Reasoning', profile: 'Opponent read',
    bet: 'Compare actions', reprice: 'Edit bets', cancel: 'Cancel', betTitle: 'Compare actions',
    priceIntro: 'Check the pot and the cost of calling to compare your options.', compare: 'Analyze actions', done: 'Done',
    stacks: 'Stacks & position', conditions: 'Opponents', responses: 'Profile & continuing range', more: 'Add an opponent', fewer: 'Remove an opponent',
    connection: 'Analysis server', useDefault: 'Use default address', motion: 'Interface motion',
    trust: 'Analysis sends the selected cards and relevant inputs. Only use a server you trust.',
    detailsMap: 'Compare actions & next cards', details: 'Compare actions', turnMap: 'Explore turn cards', riverMap: 'Explore river cards'
};
