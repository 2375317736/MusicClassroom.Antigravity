import { findMappingForMidi, isBlackMidi, midiToPitchName, midiToSolfege } from './keyboardMap';
import type { TeachingCardData, TeachingElementKind } from '../types/music';

interface StaticTeachingTemplate {
  kind: TeachingElementKind;
  title: string;
  badge: string;
  basicSummary: string;
  basicActionTip: string;
  deepPrinciple: string;
  deepMemoryTip: string;
}

const STATIC_TEACHING_MAP: Record<Exclude<TeachingElementKind, 'note'>, StaticTeachingTemplate> = {
  trebleClef: {
    kind: 'trebleClef',
    title: '高音谱号 · G 谱号的涡旋',
    badge: '页边批注 · 谱号',
    basicSummary:
      '此符号脱胎于拉丁字母 G 的中世纪花体书写。它最中央的墨线紧紧环抱住自下而上的第二条线，为整行乐谱确立了“高音”的坐标：凡落于此线者，皆为 G（sol）。',
    basicActionTip:
      '读谱时不必每次从头推算——记住第二线即是 sol，向高处迈半格便成 la，向低处退半格便是 fa。',
    deepPrinciple:
      '在十六世纪欧洲复调记谱成熟之前，谱号的位置并不固定；后世钢琴大谱表才将 G 谱号恒定置于上方五线谱的第二线，专司清朗的旋律声部。',
    deepMemoryTip:
      '“墨线绕二线，二线即为 sol。”以此一线为锚，上下高低便有了秩序。',
  },
  bassClef: {
    kind: 'bassClef',
    title: '低音谱号 · 沉静的和声之锚',
    badge: '页边批注 · 伴奏声部',
    basicSummary:
      '源于古典字母 F 的古老变形，右侧两点恰好挟持住自下而上的第四条线，将那条线定格为低音 F（fa），承载着如大提琴与钟鸣般的低音和声。',
    basicActionTip:
      '在这份手稿中，淡墨印刷的低音声部会在您弹响上方旋律时随之自动共鸣，故此刻只管专注右手旋律的流淌。',
    deepPrinciple:
      '高音谱表与低音谱表以花括号相连，合称“大谱表（Grand Staff）”。两行五线谱之间隔着一条隐去的横线——那正是中央 C 的栖身之处。',
    deepMemoryTip:
      '“两点挟四线为低音 fa。”低音奠定色彩，高音倾诉线条。',
  },
  timeSignature: {
    kind: 'timeSignature',
    title: '四四拍 · 普通拍子（Common Time）',
    badge: '页边批注 · 节律',
    basicSummary:
      '自中世纪与文艺复兴记谱法沿袭而来的“完全匀称之拍”，意指每一小节恰如四步均匀的步履，周而复始，跨过小节竖线便启新章。',
    basicActionTip:
      '上方星标每次轻落五线谱，便是其中一拍。您只需顺从内心的呼吸从一数至四，不必急于追赶。',
    deepPrinciple:
      '下方数字“4”以四分音符为一拍的时间度量，上方数字“4”规定每小节容纳四拍。许多古典前奏曲与现代抒情叙事曲皆以此为骨。',
    deepMemoryTip:
      '“四步一呼吸，一线换新章。”重拍常落在每一小节的第一步上。',
  },
  keySignature: {
    kind: 'keySignature',
    title: '自然调域 · 无升降之白键诗行',
    badge: '页边批注 · 音阶',
    basicSummary:
      '谱号旁未见升号（♯）或降号（♭）驻守，意指乐曲取法最为澄澈的 C 大调与 A 小调自然音列，宛如素纸上的纯墨笔触。',
    basicActionTip:
      '在琴键上认位时，可借由黑键“二、三成群”的疏密：两枚黑键左畔的白键恒为 do（A 键），三枚黑键左畔的白键恒为 fa（F 键）。',
    deepPrinciple:
      '中世纪教会调式逐步演变为现代大小调后，调号便置于每行之首作为“契约”，宣告全曲哪些音须固定升高或降低半音；此处空明无记，唯偶见临时记号点缀。',
    deepMemoryTip:
      '“两黑之左为 do，三黑之左为 fa。”黑白相间，自有法度。',
  },
  staffLines: {
    kind: 'staffLines',
    title: '五线四间 · 圭多之手与音高阶梯',
    badge: '页边批注 · 五线谱',
    basicSummary:
      '十一世纪意大利修道士圭多·达莱佐（Guido of Arezzo）开创了现代记谱的先河——五条平行横线与四道间隙交叠成梯，音符愈高，声亦愈清越。',
    basicActionTip:
      '可记一则流传欧洲百年的捷径：四个间隙自下而上恰好拼出英文 F · A · C · E（面容），对应 fa、la、高音 do、高音 mi；而五线谱下方独穿一短横线者，正是中央 C（do）。',
    deepPrinciple:
      '早年“圭多之手”教人以左手指节推演音阶；如今无论音符落在“线”上还是嵌在“间”里，每向上挪动半格，便意味着音阶顺次前行一步。',
    deepMemoryTip:
      '“四间拼作 F-A-C-E，一线二线 mi 与 sol；下加一线栖中央 do。”',
  },
  tempoMark: {
    kind: 'tempoMark',
    title: '行板速度 · ♩= 70 的从容叙事',
    badge: '页边批注 · 速度',
    basicSummary:
      '此处标记规定了乐曲在标准演绎下每分钟行进的拍数（BPM）。约七十拍每分，恰近人体安静时的心跳，是古典音乐中从容倾诉的“行板（Andante）”。',
    basicActionTip:
      '习琴贵在从容不迫。您可随时在角落调慢至 0.5× 或 0.75× 缓步细弹，待指尖熟悉旋律走向后再恢复原速。',
    deepPrinciple:
      '在节拍器（Metronome）于十九世纪初问世前，作曲家仅以意大利语“行板”“柔板”寄托心境；数字标记则让每一颗星标的起伏有了精确尺度。',
    deepMemoryTip:
      '慢练并非退让，而是让耳朵先于手指听见下一句的余韵。',
  },
  titleComposer: {
    kind: 'titleComposer',
    title: '手稿扉页 · 曲题与记谱体例',
    badge: '页边批注 · 扉页',
    basicSummary:
      '古典乐谱的扉页往往只以衬线题名与寥寥数语的意大利文表情记号（如 Andante cantabile，如歌的行板）交代全曲气质，余白尽归音符本身。',
    basicActionTip:
      '页面右上角已为您备好「更换曲目」入口；若想寻找其他心仪歌曲，输入歌名自动生谱的功能也即将上线。',
    deepPrinciple:
      '手稿以深浅墨色区分旋律主线与低音伴奏，使初窥门径者既能领略完整钢琴总谱的仪态，又不至于在繁复声部中迷失方向。',
    deepMemoryTip:
      '乐谱上的任意符号、线间或音符皆可轻触，以读其注。',
  },
  rest: {
    kind: 'rest',
    title: '休止符 · 乐句间的屏息与留白',
    badge: '页边批注 · 静默',
    basicSummary:
      '音乐之动人，半在发声，半在静默。这一枚如微折笔锋的符号便是休止符——它邀请手指暂离琴键，让前一缕余音在空气中缓缓散去。',
    basicActionTip:
      '行至此处时，手腕轻抬，心里默默随星标经过这一拍的空白，再接续下一句旋律。',
    deepPrinciple:
      '如同中国水墨画中的留白，巴赫与肖邦的乐句皆讲究“呼吸”。四分休止符占据一拍静默，二分休止符则静坐于第三线上停驻两拍。',
    deepMemoryTip:
      '“有声之处是音符，无声之处亦是音乐。”',
  },
  accidental: {
    kind: 'accidental',
    title: '临时变音记号 · 黑键上的微光色彩',
    badge: '页边批注 · 半音',
    basicSummary:
      '音符左侧偶现的“♯”（升号）或“♭”（降号），犹如画师在素描中添入的一笔异色：令原本的自然音升高或降低半音，步入黑键的幽微声响。',
    basicActionTip:
      '日常练习中黑键会静静隐在暗处，唯有当乐曲真正需要这半音色彩时，对应的黑檀键才会亮起提示。',
    deepPrinciple:
      '“半音”是钢琴十二平均律中相邻两键的最小距离。“♯”意为向右侧紧邻的黑键迈进半音，“♭”则向左侧退后半音。',
    deepMemoryTip:
      '“♯ 升半音向高行，♭ 降半音向低退；黑键只为点睛而亮。”',
  },
};

function getNoteStaffPoeticNote(midi: number): string {
  const map: Record<number, string> = {
    60: '它栖居在五线谱下方独穿的一道短横线上——那便是连接高音与低音天地的中央 C（do）。',
    62: '它轻悬于第一条线之下，紧挨着最底线，是由中央 do 向上迈出的第一步（re）。',
    64: '它安稳地踏在最底端的第一条线上，是高音五线谱最先遇见的线音（mi）。',
    65: '它落在自下而上的第一道间隙里——恰是“F·A·C·E”口诀中的首字母 F（fa）。',
    67: '它正落在高音谱号涡旋所环抱的第二条线上，是整行高音谱表的定音基石（sol）。',
    69: '它居于第二道间隙之中，乃“F·A·C·E”中的 A 音（la），亦是交响乐团调音的基准家族。',
    71: '它立于五线谱正中央的第三条线上，上下各有两线相护，音色清澈（si）。',
    72: '它落在第三道间隙之中——“F·A·C·E”里的 C，正是高八度的清亮 do。',
    74: '它踏在第四条线上，音高已渐入高音之境（re），键盘将自动移至高音区候您落指。',
    76: '它位于最顶端的第四道间隙里——“F·A·C·E”的最后一字 E，如远眺天际的高音 mi。',
  };
  return (
    map[midi] ??
    '它依循“线与间交错上行”的古老阶梯而立，只需照看对应键位便可自然落指。'
  );
}

export function buildNoteTeachingCard(params: {
  id: string;
  midi: number;
  durationBeats: number;
  baseOctave: number;
  anchorX: number;
  anchorY: number;
}): TeachingCardData {
  const { id, midi, durationBeats, baseOctave, anchorX, anchorY } = params;
  const pitchName = midiToPitchName(midi);
  const solfege = midiToSolfege(midi);
  const isBlack = isBlackMidi(midi);
  const mapping = findMappingForMidi(midi, baseOctave);

  const durationProse =
    durationBeats >= 4
      ? '全音符（四拍）：中空椭圆而不附符干，如一息长叹，绵延整整一小节。'
      : durationBeats >= 2
        ? '二分音符（两拍）：白腹符头配以符干，声韵停留两拍之久，令乐句从容舒展。'
        : durationBeats === 1
          ? '四分音符（一拍）：实心墨头配以符干，恰如一步稳健的足印，对应星标一落。'
          : '八分音符（半拍）：实心符头拖曳符尾或横梁相连，两音并作一拍，如低声轻语。';

  const keyAdvice = mapping
    ? `在键盘上，轻叩「${mapping.keyLabel}」键即可唤起此音（属${mapping.hand === 'left' ? '左手四键' : '右手四键'}之列），低音伴奏会随之合鸣。`
    : `此音居于相邻八度之上或之下；演奏行至此音时，系统将悄然为您移好琴键音区。`;

  return {
    id,
    kind: isBlack ? 'accidental' : 'note',
    title: `${pitchName} · 唱名 ${solfege}`,
    badge: isBlack ? '页边批注 · 临时黑键' : '页边批注 · 音符',
    basicSummary: `${durationProse} ${getNoteStaffPoeticNote(midi)}`,
    basicActionTip: keyAdvice,
    deepPrinciple: `近代五线谱以符头的“空实”与“符尾”记录时间长短，以符头在五线四间中的纵深位置记录音高起伏。音名「${pitchName}」末尾的数字标注了它所处的八度音区。`,
    deepMemoryTip: isBlack
      ? `黑键位列上方字母行（W E / T I O），与下方白键保持真实的半音邻接。`
      : `白键以主键盘行 A S D F 与 J K L ; 承接，左右手各守四音，如在古纸上落笔打字。`,
    relatedMidi: midi,
    anchorX,
    anchorY,
  };
}

export function buildStaticTeachingCard(
  kind: Exclude<TeachingElementKind, 'note'>,
  anchorX: number,
  anchorY: number,
  id?: string,
): TeachingCardData {
  const tpl = STATIC_TEACHING_MAP[kind];
  return {
    id: id ?? `static-${kind}`,
    ...tpl,
    anchorX,
    anchorY,
  };
}
