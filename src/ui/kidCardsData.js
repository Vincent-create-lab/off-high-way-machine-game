export const KID_TOTAL_STICKERS = 24;

export const KID_CARDS = [
  {
    id: 'exc_arm_kid',
    machine: 'exc',
    kind: 'principle',
    title: '近挖更有力气',
    body: '胳膊收近一点挖土最省力，伸得太远反而没力气挖不动泥巴哦！',
    voiceText: '嘿咻嘿咻！挖掘机把小胳膊收近一点，咔嚓一下就能挖起一大斗土，伸太远反而没力气啦！',
    illustrationId: 'exc_arm',
    quiz: {
      question: '挖掘机想挖起硬硬的泥巴，胳膊怎么摆最有劲？',
      options: [
        {
          label: '把斗杆收近身体用力挖',
          ok: true,
          hint: '答对啦！胳膊收近像抱大南瓜，挖土最有劲！'
        },
        {
          label: '把长臂伸到最远去够土',
          ok: false,
          hint: '哎呀，伸得越远胳膊越累，挖土就使不上劲啦！'
        }
      ]
    },
    sticker: {
      id: 'stk_exc_arm',
      name: '大力小挖臂',
      icon: '💪'
    }
  },
  {
    id: 'exc_tracks_kid',
    machine: 'exc',
    kind: 'structure',
    title: '宽宽大铁鞋',
    body: '宽宽的铁履带像大雪鞋，把重重的身体铺开踩软泥，不会陷进去哦！',
    voiceText: '咔嚓咔嚓！挖掘机穿着宽宽的大铁鞋，就像踩雪鞋一样，在软软的泥地上稳稳走路不陷脚！',
    illustrationId: 'exc_tracks',
    quiz: {
      question: '踩在软软的泥地上，穿哪种鞋不容易陷进去？',
      options: [
        {
          label: '宽宽的大雪鞋（铁履带）',
          ok: true,
          hint: '答对啦！面积越大越分散重量，踩泥稳稳的！'
        },
        {
          label: '细细的小高跟鞋',
          ok: false,
          hint: '再想想哦，鞋底太细会一脚扎进泥坑里！'
        }
      ]
    },
    sticker: {
      id: 'stk_exc_tracks',
      name: '大铁鞋徽章',
      icon: '🥾'
    }
  },
  {
    id: 'exc_steps_kid',
    machine: 'exc',
    kind: 'process',
    title: '像楼梯分层挖',
    body: '挖大坑要像走楼梯一样一层层往下挖，留出斜坡，泥土才不会塌！',
    voiceText: '沙沙沙！挖掘机先挖第一层，再像走小楼梯一样挖下一层，留出安全斜坡，泥巴就不会滑下来！',
    illustrationId: 'exc_steps',
    quiz: {
      question: '挖深坑时怎样挖才不容易塌方？',
      options: [
        {
          label: '像楼梯一样一层层带斜坡挖',
          ok: true,
          hint: '真聪明！分层留斜坡，边上的泥土才会乖乖站稳！'
        },
        {
          label: '一口气垂直挖到底再说',
          ok: false,
          hint: '危险哦！直直挖太深，边上的泥土容易滑下来塌掉！'
        }
      ]
    },
    sticker: {
      id: 'stk_exc_steps',
      name: '阶梯小能手',
      icon: '🪜'
    }
  },
  {
    id: 'loa_bend_kid',
    machine: 'loa',
    kind: 'principle',
    title: '会折腰的小车',
    body: '装载机肚子中间会咔嗒折腰拐弯，前后轮跟着走，小院子也能轻松转！',
    voiceText: '咔嗒咔嗒！装载机肚子里有个灵活的小腰关节，弯一弯身子，小圈圈里也能嗖地拐过去！',
    illustrationId: 'loa_bend',
    quiz: {
      question: '装载机为什么能在窄窄的工地里灵活转弯？',
      options: [
        {
          label: '车身中间能折腰弯过来',
          ok: true,
          hint: '答对啦！中间折腰转向，后轮跟着前轮走，圈圈特别小！'
        },
        {
          label: '四个轮子全部横着飞',
          ok: false,
          hint: '哈哈，轮子可不会飞，全靠车身中间会折腰转弯呢！'
        }
      ]
    },
    sticker: {
      id: 'stk_loa_bend',
      name: '灵活小弯腰',
      icon: '🤸'
    }
  },
  {
    id: 'loa_belly_kid',
    machine: 'loa',
    kind: 'structure',
    title: '低低抱土更稳',
    body: '铲斗装满重土要贴近地面低低开，举太高转弯容易头重脚轻侧翻哦！',
    voiceText: '呼呼！大铲斗装满重土时，要像抱大西瓜一样贴近胸口低低走，举太高转弯会晃倒哦！',
    illustrationId: 'loa_belly',
    quiz: {
      question: '装载机端着满满一斗重土开车时，铲斗放哪里更稳？',
      options: [
        {
          label: '放低贴近地面慢慢开',
          ok: true,
          hint: '太棒了！重东西放低低的，车子重心稳，不会侧翻！'
        },
        {
          label: '高高举到头顶快速拐弯',
          ok: false,
          hint: '好危险！举太高头重脚轻，一拐弯就容易歪倒啦！'
        }
      ]
    },
    sticker: {
      id: 'stk_loa_belly',
      name: '稳稳抱土斗',
      icon: '🧸'
    }
  },
  {
    id: 'loa_vrun_kid',
    machine: 'loa',
    kind: 'process',
    title: 'V字快跑搬土',
    body: '铲起土倒车时顺便拐弯，走出漂亮的V字路线，少走弯路干活快！',
    voiceText: '咻咻咻！铲满一斗土，一边倒车一边拐弯，走出漂亮的V字小路线，一次就把土送到卡车旁！',
    illustrationId: 'loa_vrun',
    quiz: {
      question: '装载机运土时走哪种路线又快又省力？',
      options: [
        {
          label: '倒车同时拐弯走V字路线',
          ok: true,
          hint: '答对啦！倒车顺便拐弯走V字，不绕远路效率最高！'
        },
        {
          label: '先直直倒出很远再掉大圈',
          ok: false,
          hint: '那样要多跑好多路，既费油又耽误工期哦！'
        }
      ]
    },
    sticker: {
      id: 'stk_loa_vrun',
      name: '闪电V字跑',
      icon: '⚡'
    }
  },
  {
    id: 'drl_sand_kid',
    machine: 'drl',
    kind: 'principle',
    title: '沙洞要轻柔钻',
    body: '碰到松松的沙子层，钻头要快转轻压慢慢进，太急太猛会把洞震塌！',
    voiceText: '嗡嗡嗡！沙子宝宝最怕震动啦，旋挖钻机在沙层里要轻手轻脚快转慢进，洞壁才不会哗啦塌掉！',
    illustrationId: 'drl_sand',
    quiz: {
      question: '钻机遇到松松散散的沙土层时应该怎么办？',
      options: [
        {
          label: '轻轻往下压、稳稳快转防塌洞',
          ok: true,
          hint: '答对啦！温柔下钻才不会把松散的沙壁震塌！'
        },
        {
          label: '用最大力气猛压硬钻',
          ok: false,
          hint: '不好啦！猛压猛冲会把沙子震散，洞壁就塌掉啦！'
        }
      ]
    },
    sticker: {
      id: 'stk_drl_sand',
      name: '沙层小卫士',
      icon: '⏳'
    }
  },
  {
    id: 'drl_collar_kid',
    machine: 'drl',
    kind: 'structure',
    title: '洞口小钢帽',
    body: '开钻前先给洞口戴上结实钢护筒，挡住松土掉进去，保护钻杆稳稳钻！',
    voiceText: '叮当叮当！先把大钢护筒像小帽子一样套在洞口，外面的泥土掉不进来，钻杆就能直直往下钻！',
    illustrationId: 'drl_collar',
    quiz: {
      question: '为什么钻机开始钻洞前要先放一个大钢护筒？',
      options: [
        {
          label: '保护洞口不让松土掉进洞里',
          ok: true,
          hint: '真棒！钢护筒就像小盾牌，稳稳护住洞口边缘！'
        },
        {
          label: '用来给钻头当帽子遮太阳',
          ok: false,
          hint: '哈哈不是遮太阳哦，它是用来挡住洞口松土防塌的！'
        }
      ]
    },
    sticker: {
      id: 'stk_drl_collar',
      name: '铁盾护筒章',
      icon: '🛡️'
    }
  },
  {
    id: 'drl_lift_kid',
    machine: 'drl',
    kind: 'process',
    title: '提斗倒渣再钻',
    body: '钻斗装满泥土就先提上来甩空，再去钻下一段，不贪心才不会卡钻头！',
    voiceText: '呼噜呼噜！钻斗的肚子吃饱泥巴啦，赶紧提上来倒干净再下去钻，才不会被泥渣卡住哦！',
    illustrationId: 'drl_lift',
    quiz: {
      question: '钻斗在地下装满泥土后应该怎么做？',
      options: [
        {
          label: '先提上来倒空泥土再继续钻',
          ok: true,
          hint: '答对啦！分段提钻倒渣，洞才能钻得又直又深！'
        },
        {
          label: '一直硬往下压不用提上来',
          ok: false,
          hint: '泥巴挤满钻斗会堵住，硬压会把钻头卡在洞里哦！'
        }
      ]
    },
    sticker: {
      id: 'stk_drl_lift',
      name: '旋风清渣手',
      icon: '🌀'
    }
  },
  {
    id: 'gar_press_kid',
    machine: 'gar',
    kind: 'principle',
    title: '大力压扁魔法',
    body: '大推板把蓬蓬松松的垃圾推进去压扁，一个小车厢能装两车垃圾！',
    voiceText: '吱——哐当！垃圾车肚子里的大推板用力一挤，蓬松的纸箱变扁扁，一车能装两倍那么多！',
    illustrationId: 'gar_press',
    quiz: {
      question: '垃圾车怎么判断自己有没有装满？',
      options: [
        {
          label: '看里面有没有被推板压紧实',
          ok: true,
          hint: '答对啦！推板把垃圾压得越紧实，装得才真多！'
        },
        {
          label: '只看车尾料斗口有没有堆满',
          ok: false,
          hint: '不对哦，料斗口堆着其实里面可能还松松空空的呢！'
        }
      ]
    },
    sticker: {
      id: 'stk_gar_press',
      name: '魔法压缩盒',
      icon: '📦'
    }
  },
  {
    id: 'gar_box_kid',
    machine: 'gar',
    kind: 'structure',
    title: '密封铁肚子',
    body: '车厢穿着结实铁肋骨，还有橡胶密封条锁住污水，一路干净不滴漏！',
    voiceText: '嘀嘀！垃圾车的大铁肚子有一排结实的铁肋骨，还有紧紧的密封条，污水一滴也不会漏出来！',
    illustrationId: 'gar_box',
    quiz: {
      question: '垃圾车厢上的密封胶条和竖条铁肋骨有什么用？',
      options: [
        {
          label: '抗住挤压力并且锁住脏水不滴漏',
          ok: true,
          hint: '太聪明啦！既不怕垃圾撑鼓车厢，又能保持马路干净！'
        },
        {
          label: '只是画上去好看的花纹装饰',
          ok: false,
          hint: '才不是装饰呢，它们要扛住压扁垃圾的巨大推力！'
        }
      ]
    },
    sticker: {
      id: 'stk_gar_box',
      name: '干净密封厢',
      icon: '🚛'
    }
  },
  {
    id: 'gar_brake_kid',
    machine: 'gar',
    kind: 'process',
    title: '吃饱提前刹车',
    body: '装得满满重重的车子冲劲很大，转弯和红灯前一定要早早松油踩刹车！',
    voiceText: '呜——嘀！垃圾车吃饱肚子变得好重好重，向前滑的冲劲大，路口要提前轻轻踩刹车！',
    illustrationId: 'gar_brake',
    quiz: {
      question: '满载垃圾的车比空车重好多，开车时要注意什么？',
      options: [
        {
          label: '要提前减速留出更长的刹车距离',
          ok: true,
          hint: '答对啦！车越重越难一下子停稳，提前刹车最安全！'
        },
        {
          label: '车重抓地牢可以急刹立刻停',
          ok: false,
          hint: '危险哦！重车冲劲大，急刹车要滑出好远才停得住！'
        }
      ]
    },
    sticker: {
      id: 'stk_gar_brake',
      name: '安全小红灯',
      icon: '🚦'
    }
  },
  {
    id: 'rol_vib_kid',
    machine: 'rol',
    kind: 'principle',
    title: '大铁鼓嗡嗡震',
    body: '前轮大铁鼓嗡嗡抖动，把石子泥土震得手拉手挤紧，地面变得平又硬！',
    voiceText: '咚咚嗡嗡！压路机的大铁轮边滚边跳舞震动，松松的泥土石子吓得赶紧挤在一起变紧实！',
    illustrationId: 'rol_vib',
    quiz: {
      question: '压路机怎样开，地面才能压得最紧实？',
      options: [
        {
          label: '开着震动慢慢稳稳地压过去',
          ok: true,
          hint: '答对啦！慢行加上震动，土石颗粒才能震实压紧！'
        },
        {
          label: '关掉震动像赛车一样飞快冲',
          ok: false,
          hint: '跑太快轮子一晃而过，底下的泥土还是松松的哦！'
        }
      ]
    },
    sticker: {
      id: 'stk_rol_vib',
      name: '震动小鼓手',
      icon: '🥁'
    }
  },
  {
    id: 'rol_cushion_kid',
    machine: 'rol',
    kind: 'structure',
    title: '司机软软减震垫',
    body: '大铁轮震得欢，中间装了软软橡胶减震垫挡住震动，司机坐着稳稳的！',
    voiceText: '嗡嗡嗡！前面大铁轮抖得像打鼓，幸好驾驶室下面垫了软软橡胶块，司机叔叔一点也不晕！',
    illustrationId: 'rol_cushion',
    quiz: {
      question: '压路机前轮震动那么厉害，为什么司机坐在上面不会颠散架？',
      options: [
        {
          label: '车架和驾驶室中间有橡胶减震垫',
          ok: true,
          hint: '真棒！软软的橡胶垫把震动吸收掉，只让前轮震泥土！'
        },
        {
          label: '司机座位底下装了四个弹簧床',
          ok: false,
          hint: '靠的是车架间的橡胶减震块，把前轮震动隔离开啦！'
        }
      ]
    },
    sticker: {
      id: 'stk_rol_cushion',
      name: '软软减震垫',
      icon: '🛋️'
    }
  },
  {
    id: 'rol_crack_kid',
    machine: 'rol',
    kind: 'process',
    title: '压太多遍会裂',
    body: '地面不是压越多遍越好哦，压过头会把压好的地坪挤裂开，刚刚好就行！',
    voiceText: '咔嚓！哎呀呀，地面已经硬邦邦啦，再压下去就会像饼干一样碎裂开，压够遍数就停手！',
    illustrationId: 'rol_crack',
    quiz: {
      question: '压路机压地坪时，是不是压得遍数越多越好？',
      options: [
        {
          label: '不是，压太多遍反而会把地面压裂',
          ok: true,
          hint: '答对啦！过犹不及，达到标准遍数就换下一条道！'
        },
        {
          label: '是的，压上一百遍地面越硬越好',
          ok: false,
          hint: '错啦！压过头会把石子挤碎，地面反倒开裂不能用！'
        }
      ]
    },
    sticker: {
      id: 'stk_rol_crack',
      name: '刚刚好砖块',
      icon: '🧱'
    }
  },
  {
    id: 'crn_melon_kid',
    machine: 'crn',
    kind: 'principle',
    title: '伸远拎不动瓜',
    body: '胳膊伸得越远能拎的东西越轻，想吊大重物就要把吊臂收近一些！',
    voiceText: '哎哟喂！胳膊伸直拎西瓜好重呀！大吊车吊臂伸得越远，能吊的重量就变得越轻越容易倾倒！',
    illustrationId: 'crn_melon',
    quiz: {
      question: '大吊车想吊起最重的钢梁，应该怎么放吊点？',
      options: [
        {
          label: '让钢梁靠吊车近一点再起吊',
          ok: true,
          hint: '答对啦！离得越近吊臂越省力，能吊起来的重量越大！'
        },
        {
          label: '把长臂平平伸到最远去吊',
          ok: false,
          hint: '太远啦！吊臂伸越远能吊越轻，硬吊会翘尾巴翻车！'
        }
      ]
    },
    sticker: {
      id: 'stk_crn_melon',
      name: '西瓜大力士',
      icon: '🍉'
    }
  },
  {
    id: 'crn_legs_kid',
    machine: 'crn',
    kind: 'structure',
    title: '拎瓜与大铁腿',
    body: '伸直胳膊拎大西瓜会累，先撑好四条大铁腿稳稳站住，才不会摔倒！',
    voiceText: '呼呼！伸直胳膊拎大西瓜好重呀！大吊车干活前先咔嗒撑好四条大铁腿，稳稳当当不摔倒！',
    illustrationId: 'crn_legs',
    quiz: {
      question: '大吊车要吊起很重的钢梁时，应该先做什么？',
      options: [
        {
          label: '先撑开四条大铁腿站稳',
          ok: true,
          hint: '太棒了！四条大铁腿撑开后，大吊车稳如泰山！'
        },
        {
          label: '直接靠轮胎原地起吊',
          ok: false,
          hint: '危险哦！只靠轮胎撑不住，容易向一边歪倒！'
        }
      ]
    },
    sticker: {
      id: 'stk_crn_legs',
      name: '稳稳大铁腿',
      icon: '🦾'
    }
  },
  {
    id: 'crn_sway_kid',
    machine: 'crn',
    kind: 'process',
    title: '慢慢转不荡秋千',
    body: '长绳吊钢梁猛地急停会像秋千一样乱晃，轻轻转、慢慢停才会稳稳落位！',
    voiceText: '呼——晃晃！吊钩下面的大钢梁像荡秋千，大吊车要轻轻启动、慢慢刹车，等它不晃再放下！',
    illustrationId: 'crn_sway',
    quiz: {
      question: '吊着重物转动时怎样才不会像秋千一样甩来甩去？',
      options: [
        {
          label: '温柔地转、慢慢地停下来',
          ok: true,
          hint: '真厉害！慢起慢停不急刹，钢梁才会乖乖稳稳落位！'
        },
        {
          label: '用最快速度转完突然急刹车',
          ok: false,
          hint: '不好！急刹车会让重物剧烈摆动，容易撞坏东西哦！'
        }
      ]
    },
    sticker: {
      id: 'stk_crn_sway',
      name: '稳稳气球钩',
      icon: '🎈'
    }
  },
  {
    id: 'mix_drum_kid',
    machine: 'mix',
    kind: 'principle',
    title: '转转桶防结块',
    body: '大梨子罐子一直转，把水泥沙子石子拌匀，停太久水泥就会变硬块哦！',
    voiceText: '呼噜呼噜转圈圈！搅拌车背着大梨子罐子一直滚呀滚，水泥沙子才会乖乖不结块！',
    illustrationId: 'mix_drum',
    quiz: {
      question: '为什么路上的混凝土搅拌车罐子总是在转呀转？',
      options: [
        {
          label: '一直拌匀防止水泥变硬结块',
          ok: true,
          hint: '答对啦！不停地慢慢转动，混凝土就能一直保持湿润均匀！'
        },
        {
          label: '只是为了像风车一样好玩',
          ok: false,
          hint: '不是哦，如果停下来太久，水泥在罐子里结成石头就倒不出来啦！'
        }
      ]
    },
    sticker: {
      id: 'stk_mix_drum',
      name: '转转魔力罐',
      icon: '🌀'
    }
  },
  {
    id: 'mix_reverse_kid',
    machine: 'mix',
    kind: 'structure',
    title: '正转拌反转吐',
    body: '罐子正着转把料往里搅，倒着转就把滑溜溜的混凝土顺螺旋滑梯送出来！',
    voiceText: '咔哒换方向！罐子正着转在里面炒菜拌匀，倒着转就把水泥糊糊沿着螺旋楼梯吐出来啦！',
    illustrationId: 'mix_reverse',
    quiz: {
      question: '搅拌车肚子里的螺旋叶片，往哪边转能把混凝土倒出来？',
      options: [
        {
          label: '倒着转顺着螺旋送出罐口',
          ok: true,
          hint: '太聪明了！正转往里拌，反转往外送，像拧螺丝一样神奇！'
        },
        {
          label: '必须停住不动等它自己流',
          ok: false,
          hint: '不对哦，螺旋叶片只有倒着转才能把深处的混凝土推出来！'
        }
      ]
    },
    sticker: {
      id: 'stk_mix_reverse',
      name: '螺旋大滑梯',
      icon: '🍭'
    }
  },
  {
    id: 'mix_chute_kid',
    machine: 'mix',
    kind: 'process',
    title: '长长滑梯浇灌',
    body: '车尾的长铁滑梯会左右摆动，像喂小鸟一样把湿水泥精准送进桩洞里！',
    voiceText: '哗啦啦——搅拌车伸出长长铁滑梯，左右摆一摆，稳稳把灰灰的水泥送进地基里！',
    illustrationId: 'mix_chute',
    quiz: {
      question: '搅拌车倒完混凝土后，要用随车水箱的水做什么？',
      options: [
        {
          label: '把滚筒和长滑梯冲洗干净',
          ok: true,
          hint: '答对啦！洗干净才不会留下一层硬硬的水泥壳！'
        },
        {
          label: '给车轮胎洗澡吹泡泡',
          ok: false,
          hint: '小水箱的水最主要用来冲洗搅拌罐和卸料滑梯哦！'
        }
      ]
    },
    sticker: {
      id: 'stk_mix_chute',
      name: '精准浇灌手',
      icon: '🌊'
    }
  },
  {
    id: 'dmp_hoist_kid',
    machine: 'dmp',
    kind: 'principle',
    title: '大力顶起大货斗',
    body: '车头后面的粗铁柱一节节伸长，把重重一车金黄沙子像滑梯一样倒出去！',
    voiceText: '嘶——呼！大运沙车肚子下面的铁柱子一节节顶高，整车金黄沙子哗啦啦滑下大斜坡！',
    illustrationId: 'dmp_hoist',
    quiz: {
      question: '大运沙车是怎么把一车满满的沙子很快倒光的？',
      options: [
        {
          label: '用大力铁柱顶起货斗变滑梯',
          ok: true,
          hint: '答对啦！货斗翘成大斜坡，沙子一下就滑光光！'
        },
        {
          label: '靠司机拿小铁锹一铲一铲挖',
          ok: false,
          hint: '那也太累啦！运沙车靠大力举升油缸一秒变大滑梯！'
        }
      ]
    },
    sticker: {
      id: 'stk_dmp_hoist',
      name: '大力跷跷斗',
      icon: '⛰️'
    }
  },
  {
    id: 'dmp_slope_kid',
    machine: 'dmp',
    kind: 'process',
    title: '举斗时不能快跑',
    body: '货斗举得高高时头重脚轻，得先停稳平地再倒沙，千万不能边跑边拐弯！',
    voiceText: '哎呀小心！把大货斗高高举起来时千万不要快速拐弯，停在平地上才不会侧倒哦！',
    illustrationId: 'dmp_slope',
    quiz: {
      question: '运沙车把大货斗高高举起来倒沙子时，怎样最安全？',
      options: [
        {
          label: '停在平地上稳稳倒完再降斗',
          ok: true,
          hint: '真棒！平地停稳再举斗，倒完降下再开车，最稳最安全！'
        },
        {
          label: '举着高高的货斗加速急转弯',
          ok: false,
          hint: '好危险！高高举起时重心偏高，急转弯容易翻车哦！'
        }
      ]
    },
    sticker: {
      id: 'stk_dmp_slope',
      name: '平地稳稳章',
      icon: '🛡️'
    }
  },
  {
    id: 'dmp_relay_kid',
    machine: 'dmp',
    kind: 'structure',
    title: '沙子搬运大接力',
    body: '装载机把金沙铲进大货斗，运沙车一趟运一大家子沙子铺平超市大广场！',
    voiceText: '嘀嘀！装载机哥哥舀一斗，运沙车大肚皮装满满，一起接力铺好超市门口大广场！',
    illustrationId: 'dmp_relay',
    quiz: {
      question: '运沙车驾驶室顶上为什么有一块厚厚的遮阳铁檐？',
      options: [
        {
          label: '挡住掉落沙石保护驾驶室',
          ok: true,
          hint: '答对啦！像头盔一样护住车顶，装沙石时超安心！'
        },
        {
          label: '用来晒衣服放小玩具',
          ok: false,
          hint: '不对哦，那是结实的防砸铁盾牌，用来保护驾驶室安全！'
        }
      ]
    },
    sticker: {
      id: 'stk_dmp_relay',
      name: '黄金搬运王',
      icon: '🚚'
    }
  }
];
