// The Chinese source strings double as the fallback for offline builds.
export const messages={
 '语言':['Language','言語'],
 '✦　追逐星星':['✦ Chasing stars','✦　星を追いかけて'],
 '追星':['Chase','星を追う'],
 '星星落在手心':['A star in my hands','手のひらに落ちた星'],
 '空无一人的小镇':['A Town with No One','だれもいない町'],
 '回到晨曦':['Dawn','朝に戻る'],'月夜':['Night','月夜'],
 '音效关':['Sound off','音オフ'],'音效开':['Sound on','音オン'],'音效不可用':['No sound','音声なし'],
 '桌面版下载':['Desktop downloads','デスクトップ版をダウンロード'],
 '预览版':['Preview','プレビュー版'],
 'macOS 14+ · 已签名并通过 Apple 公证':['macOS 14+ · Developer ID signed · Apple notarized','macOS 14 以上 · 署名済み・Apple 公証済み'],
 'Windows / Ubuntu · 预览版 2 · 未签名，未经实机测试':['Windows / Ubuntu · Preview 2 · Unsigned, untested on hardware','Windows / Ubuntu · プレビュー 2 · 未署名・実機未検証'],
 'Windows 已代码签名 · Ubuntu 未签名（附 SHA-256）':['Windows code-signed · Ubuntu unsigned (SHA-256 provided)','Windows 署名済み · Ubuntu 未署名（SHA-256 あり）'],
 '安装说明与校验 ↗':['Installation & checksum ↗','インストールと検証 ↗'],
 '全部版本 ↗':['Releases ↗','全バージョン ↗'],
 '角色颜色':['Outfit color','衣装の色'],'淡粉色':['Soft pink','淡いピンク'],'深紫色':['Deep purple','深紫'],
 '♫ 背景乐':['♫ Music','♫ BGM'],'♫ 播放中':['♫ Playing','♫ 再生中'],
 '本地背景乐':['Local music','端末の音楽'],'关闭播放器':['Close player','プレーヤーを閉じる'],
 '背景乐':['Background music','BGM'],"Raison d'être · 田中理恵":["Raison d'être · Rie Tanaka","Raison d'être · 田中理恵"],
 '默认曲目':['Default track','デフォルト曲'],
 '♫ 点击播放':['♫ Play music','♫ 音楽を再生'],
 '♫ 加载中':['♫ Loading','♫ 読み込み中'],'播放':['Play','再生'],'进度':['Seek','再生位置'],
 '音乐加载失败，请点击重试':['Music failed to load. Click to retry.','読み込みに失敗しました。クリックで再試行'],
 '选择音频后循环播放，文件不会上传。':['Choose a track to play on repeat. It stays on your device.','選んだ曲を繰り返し再生します。ファイルはアップロードされません。'],
 '选择本地音频':['Choose audio file','音声ファイルを選ぶ'],'更换音频':['Change track','曲を変更'],
 '请点击播放按钮':['Press play to start.','再生ボタンを押してください。'],
 '无法播放此文件，请更换音频。':['This file cannot be played. Choose another track.','再生できません。別の曲を選んでください。'],
 '自由追星':['Chase','自由に遊ぶ'],'环绕演示':['Orbit','周回'],'待机演示':['Rest','おやすみ'],'互动演示':['Gestures','ふれあい'],
 '大小':['Size','サイズ'],'角色大小':['Character size','キャラクターの大きさ'],
 '移动鼠标追星 · 停下抱星 · 轻点跳跃':['Move to chase · Stop to hug the star · Tap to jump','動かして追いかける · 止めて星を抱く · タップでジャンプ'],
 '抱星 · 坐下 · 入睡 · 苏醒':['Hug the star · Sit · Sleep · Wake up','星を抱く · 座る · 眠る · 目覚める'],
 '轻点跳跃 · 拖动伸手 · 左右轻抚或快摇 · 滚轮抛星':['Tap to jump · Drag to reach · Sway or shake · Scroll to toss','タップでジャンプ · ドラッグで手を伸ばす · なでる · スクロールで星を投げる'],
 '轻轻左右抚摸':['Move gently from side to side to pet her','左右にゆっくり動かしてなでる'],
 '快速摇晃 · 晕乎乎坐下':['Shake quickly to make her dizzy','素早く振ると目を回して座る'],
 '按住拖动 · 伸手够星星':['Drag to reach for the star','ドラッグで星に手を伸ばす'],
 '快速划动 · 腾空追星，停下急刹':['Move quickly to fly · Stop to brake','素早く動かして飛ぶ · 止めて急ブレーキ'],
 '滚动滚轮 · 抛起星星':['Scroll to toss the star','スクロールで星を投げる'],
 '☀　晨光':['☀ Dawn','☀ 朝'],'☾　夜色':['☾ Night','☾ 夜'],
 '正面':['Front','正面'],'侧面':['Side','横向き'],'背面':['Back','後ろ姿'],'坐下':['Sit','座る'],'抱星':['Hug','星を抱く'],
 '移动星星带她跑　·　停下接星　·　轻点跳跃':['Move the star to run · Stop to catch · Tap to jump','星を動かして走る · 止めてキャッチ · タップでジャンプ'],
 '轻点画面，回到追星模式':['Tap anywhere to chase again','画面をタップして星を追う']
}

export function resolveLanguage(saved,languages,requested){
 if(requested==='zh')return 'zh-CN'
 if(['zh-CN','en','ja'].includes(requested))return requested
 if(['zh-CN','en','ja'].includes(saved))return saved
 for(const tag of languages){
  const code=tag.toLowerCase().split('-')[0]
  if(code==='zh')return 'zh-CN'
  if(code==='en'||code==='ja')return code
 }
 return 'zh-CN'
}
export function translate(source,lang){
 if(lang==='zh-CN')return source
 return messages[source]?.[lang==='en'?0:1]??source
}
