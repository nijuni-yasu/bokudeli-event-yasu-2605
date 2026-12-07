import { ja } from 'vuetify/lib/locale/index.mjs'
import { LEGAL_URLS } from '@shokujii/base/constants/legalUrls.js'

export default {
  $vuetify: ja,
  login: {
    title: 'shokujii 店舗管理画面',
    email_label: 'Email',
    password_label: 'Password',
    submit: 'ログイン',
    forgot_password: 'パスワードを忘れましたか？',
    error_could_not_login: 'ログインできませんでした',
    error_could_not_send_email: 'メールを送信できませんでした',
    message_email_sent: 'パスワード再設定用のメールを送信しました',
  },
  logout: 'ログアウト',
  navigation: {
    home: 'HOME',
    shop: '店舗設定',
    menu: 'メニュー設定',
    option: 'オプション設定',
    menu_list: 'メニューリスト設定',
    service_formats: '業態設定',
    order: '注文一覧',
    manual: '店舗マニュアル',
    community: '店舗主催設定',
    event: '店舗主催イベント',
    shokujii: 'shokujii公式サイト',
    about: 'shokujiiって？',
  },
  forgot_password_dialog: {
    title: 'パスワードの再設定',
    message: 'パスワード再設定用のメールを送信します。登録されているメールアドレスを入力してください。',
  },
  home: {
    title1: 'shokujiiについて',
    message1: `<p>コミュニティフードデリバリー「ぼくデリ」は、<b>食事でつながる「shokujii」</b>に生まれ変わりました。<br />
                <b>「孤食を減らし、団欒を増やす」</b>をミッションに掲げ、人と人を食事でつなぐサービスづくりに、邁進してまいります。<br />
                 変わらぬご愛顧をいただきますようお願いいたします。</p>
                 <p><a href="https://shokujii.jp" target="_blank">shokujii公式サイト</a><br />
                 <a href="https://about.shokujii.jp" target="_blank">shokujiiって？</a></p>`,
    title2: 'TODOリスト',
    todo_list: [
      [
        'STEP(1)',
        '<a href="https://bit.ly/4fYBbiJ" target="_blank">店舗マニュアル</a> を一読し「設定方法」や「注文受付」「配送」の流れをチェック📗',
      ],
      [
        'STEP(2)',
        `<a href="https://form.run/@shokujii-entry" target="blank">店舗掲載申し込みフォーム</a> にて「飲食店営業許可証」や「銀行口座」などを入力して送信。<br />
        送信前に <a href="${LEGAL_URLS.partnerTerms}" target="_blank" rel="noopener noreferrer">店舗利用規約</a> をご確認ください ✅`,
      ],
      [
        'STEP(3)',
        '<a href="/shop">店舗設定画面</a> で「店舗情報」「注文最小個数」「配送距離」「営業曜日・時間」「注文期限」「メールアドレス」などを入力して、店舗設定をしてください✍',
      ],
      [
        'STEP(4)',
        '<a href="/menu">メニュー設定画面</a> で「メニュー名」「メニュー説明文」「メニュー価格」「メニュー画像」を入力して追加🍱',
      ],
      [
        'STEP(5)',
        `全ての設定が完了したら <a href="/shop">店舗設定画面</a> の「開店設定」にて「開店」にしてください。<br />
                サポートチームにて内容の確認ができ次第、公開完了🎉 主催者さまからのご予約をお待ちください。`,
      ],
      [
        'STEP(6)',
        `ランチ会や食事会の主催者さまから予約申請メールが届いたら <a href="/order">注文一覧画面</a> にて内容を確認。<br />
                「予約承認」もしくは「予約却下」を選択してメールを送信してください📩`,
      ],
      [
        'STEP(7)',
        `「注文期限」になりましたら、注文個数や内容が確定！<br />
                デリバリーやテイクアウトにて、お客様に商品をお届けください 🚲 🛵 🚚💨<br />
                お弁当箱への「お名前」と「メニュー名」の記載もお忘れなく🍱✍`,
      ],
      [
        'STEP(8)',
        `主催者や参加者は、WEBにてオンライン決済済み💳<br />
                  注文金額から決済手数料を差し引いた上で、月末締め・翌月末払いにて銀行振込いたします。<br />`,
      ],
      [
        '連絡先',
        `ご不明点などありましたらメールや電話にて、サポートチームまでお気軽にご連絡ください。<br />
           📩 メールアドレス : support@nijuni.jp<br />
           📞 電話番号 : 050-3580-5122`,
      ],
      [
        'SNS',
        `SNSも更新中！ぜひフォローしてください💬<br />
      <a href="https://x.com/shokujii_jp" target="blank">X(旧Twitter)</a>
      <a href="https://www.instagram.com/shokujii_jp/" target="blank">Instagram</a>
      <a href="https://www.facebook.com/shokujii" target="blank">Facebook</a>
      <a href="https://note.com/shokujii" target="blank">note</a>
      `,
      ],
    ],
  },
  shop: {
    submit: '保存する',
    saved: '保存しました',
    save_error: '保存できませんでした',
    info: '店舗情報',
    name: '店舗名',
    genre: 'カテゴリ',
    description: '店舗紹介文',
    url: '店舗情報URL',
    url_hint: '店舗公式HPまたは食べログなどのURLを入力してください',
    url_twitter: 'X(Twitter) URL',
    url_twitter_hint: 'X(旧Twitter)アカウントを入力してください',
    url_facebook: 'Facebook URL',
    url_facebook_hint: 'Facebookページのアカウントを入力してください',
    url_instagram: 'Instagram URL',
    url_instagram_hint: 'Instagramアカウントを入力してください',
    image: '店舗画像',
    image_hint: '※店舗画像の推奨サイズは600x315pxです。',
    base_point: '配送中心地',
    base_point_hint: '※配送中心地は、店舗の郵便番号<span class="text-h3">{0}</span>をもとに自動算出しています。',
    postalcodet_error_fetch:
      '郵便番号から位置情報を取得する際にエラーが発生しました。しばらく時間をおいて再度お試しください。',
    postalcode_error_not_found:
      '入力された郵便番号から位置情報を取得できませんでした。郵便番号が正しいかご確認ください。',
    postalcode_error_title: '郵便番号取得エラー',
    range_min_orders: '配送距離＆注文最小個数',
    range: '配送距離(半径km)',
    min_orders: '注文最小個数',
    range_min_orders_hint: `※ 配送距離 と 注文最小個数 は複数設定することができます。<br />
                              ※ <b>[2km以内 4個以上] [5km以内 6個以上] [10km以内 8個以上]</b> が推奨設定です。<br />
                              ※ 注文最小個数を下回る注文となった場合、1個あたり500円の配送料がお支払いされます。配送料の上限金額は5,000円です。<br />
                              ※ 配送料は主催者がお支払いするため、多すぎる個数は選ばれにくい傾向にあります。<b>気軽に食事会をはじめられる個数に設定</b>してください。<br />
                              ※ 設定について詳しくは <a href="https://docs.google.com/presentation/d/1TJF92qrL1x8b-k3sYiVtmcOJ4YZNof4l5IYmXJIMQsg/edit#slide=id.g2ffdee5a4fe_1_406" target="_blank">店舗マニュアル</a>を参照ください。<br />`,
    time_start: '開始時刻（第{0}部）',
    time_end: '終了時刻（第{0}部）',
    time_end_after_start: '開始時刻より後にしてください',
    time_start2_after_end: '第1部の終了時刻より後にしてください',
    time2_pair_required: '第2部の開始時刻と終了時刻は、両方入力するか、両方未入力にしてください',
    range_min_orders_pair_required: '配送距離と注文最小個数は、セットで入力してください',
    time_hint: `※ 営業曜日と配送時間を設定してください。<br />
                  ※ 「10:00~14:00」「17:00~22:00」のように2部に分けて設定することも可能です。<br />`,
    service_formats_moved: '営業曜日・時間、注文期限、配送距離＆注文最小個数は、業態ごとに設定します。',
    deadline_date: '日付',
    deadline_time: '時刻',
    deadline_hint: `※ 注文期限を設定してください。<br />
                      ※ イベント参加者は、注文期限まで「個別に注文」と「個別にキャンセル」をすることができます。<br />
                      ※ イベント参加者は、注文期限直前に注文確定する傾向にあるため、注文期限が遅い方が注文個数は増える傾向にあります。<br />
                      ※ イベント主催者は、1人でも多くの方を集客したいため、注文期限が遅いお店を選ぶ傾向にあります。<br />`,
    email_sub: 'サブメールアドレス',
    email_sub_n: 'サブメールアドレス{0}',
    email_sub_hint: `※サブメールアドレスを設定すると注文メールが配信されるようになります。<br />
                       ※サブメールアドレスの入力ミスには十分ご注意ください。`,
    is_open: '開店設定',
    label_open: '開店(OPEN)',
    label_close: '閉店(CLOSE)',
    is_open_hint: `※「開店」とすると、ユーザーからの予約や注文が可能になります。<br />
                     ※「閉店」とすると、非公開となり、新規の予約は入りません。<br />
                     ※ すべての設定が完了したら「開店」として「保存」してください。<br />
                     ※ サポートチームが確認したのちに、店舗が公開されます。`,
    invoice: '適格請求書登録事業者情報',
    has_invoice: '登録している',
    no_invoice: '登録していない',
    invoice_hint: `※ 適格請求書登録番号を設定してください。<br />
                      ※ 参加者がダウンロードする領収書に適格請求書登録番号が表示されるようになります。`,
    deadline_before_time: '開始{0}時間前',
    deadline_day_before_time: '前日{0}',
  },
  menu: {
    add: 'メニューの追加',
    edit: 'メニューの追加・編集',
    delete_confirm: 'メニューを削除しますか？',
    saved: 'メニューを保存しました',
    save_error: '保存できませんでした',
    save_loading: '業態とメニューリストを読み込み中です。少し待ってからもう一度お試しください。',
    save_error_menu_list_missing: '選んだメニューリストが削除されていました。画面を開き直してください。',
    save_error_menu_list_full:
      'メニューリストに入るメニューは 100 品までです。チェックを外すか、メニューリストを整理してください。',
    deleted: 'メニューを削除しました',
    delete_error: '削除できませんでした',
    save_sort_order: '並び順を保存',
    sort_order_saved: '並び順を保存しました',
    sort_order_save_error: '並び順の保存に失敗しました',
    example: {
      name: '例）サラダ弁当',
      description: '手間隙かけて作りました、季節のお野菜たっぷりのサラダ弁当です。',
    },
  },
  options: {
    add: 'オプションの追加',
    edit: 'オプションの編集',
    intro:
      'メニューに設定できる「オプションメニュー」の選択肢を作成します。\n大盛り、トッピング、ドリンクセットなど、同じ選択肢を複数のメニューで使えます。\n作成したあとは、メニュー編集画面の「設定するオプション」で各メニューに設定してください。',
    empty: 'オプションはまだありません',
    saved: 'オプションを保存しました',
    save_error: 'オプションを保存できませんでした',
    deleted: 'オプションを削除しました',
    delete_error: 'オプションを削除できませんでした',
    delete_min_total_error:
      '削除すると1円未満になるメニューがあります。先にメニューの価格やオプションを変更してください。',
    delete_confirm: 'このオプションを削除しますか？メニューから外されます。',
    delete: '削除',
    unused: '未使用',
  },
  menu_lists: {
    add: 'メニューリストの追加',
    edit: 'メニューリストの編集',
    intro:
      'メニューをまとめた「メニューリスト」を作ります。\n「ランチ」「ディナー」「テイクアウト用」のように、時間帯や提供の仕方に合わせてメニューを分けられます。',
    empty: 'メニューリストはまだありません',
    menu_count: 'メニュー {0} 品',
    missing_menus: '削除されたメニューが含まれています。編集して保存すると、リストから外れます。',
    saved: 'メニューリストを保存しました',
    save_error: 'メニューリストを保存できませんでした',
    save_error_missing_menu: '削除されたメニューが含まれているため保存できませんでした。画面を開き直してください。',
    deleted: 'メニューリストを削除しました',
    delete_error: 'メニューリストを削除できませんでした',
    delete_confirm: '「{0}」を削除しますか？',
    /** {0} 業態の種類、{1} 店舗名 */
    format_name: '{0}（{1}）',
    delete_error_in_use: '「{0}」で使っているため削除できません。先に業態設定からこのメニューリストを外してください。',
    new_menu_lists: '入れるメニューリスト',
    new_menu_lists_hint: 'デリバリー・テイクアウトで使っているリストは、はじめからチェックしています',
    delete_error_in_event: '開催前のイベントで使っているため削除できません。イベントが終わってから削除してください。',
    delete_error_loading: '業態を読み込み中です。少し待ってからもう一度お試しください。',
    used_by: '業態で使用中: {0}',
    delete: '削除',
  },
  service_formats: {
    title: '業態設定',
    intro:
      'デリバリー・テイクアウト・イートインを、それぞれ受け付けるかどうかと、営業時間・注文期限・メニューリストを設定します。\nイベントを作る人は、受け付けている業態から選びます。',
    no_shop: '店舗情報を保存すると、業態を設定できます。',
    no_accepting:
      '受け付けている業態がありません。どれか 1 つを「受け付ける」にするまで、イベントを作る人にお店が表示されません。',
    shop: '店舗',
    types: {
      delivery: 'デリバリー',
      takeout: 'テイクアウト',
      eatin: 'イートイン',
    },
    saved: '業態を保存しました',
    errors: {
      menu_list_missing: '削除されたメニューリストが含まれています。選び直してください。',
      invalid_content: '入力内容に不備があります。営業時間とメニューリストを確認してください。',
      save: '業態を保存できませんでした',
    },
  },
  service_format_edit_card: {
    accepting: '受け付ける',
    not_accepting: '受け付けない',
    accepting_hint: {
      delivery: 'お店からイベント会場へ届けます',
      takeout: 'イベントを作る人がお店で受け取ります',
      eatin: 'イベントの参加者がお店に来て食事します',
    },
    hours: {
      delivery: '営業曜日・配送時間',
      takeout: '営業曜日・受け取り時間',
      eatin: '営業曜日・営業時間',
    },
    deadline: '注文期限',
    menu_list: 'メニューリスト',
    menu_list_hint: 'このリストのメニューを出します。イベントを作る人は選びません',
    menu_lists_part: '第{0}部のメニューリスト',
    menu_lists_part_hint: 'イベントを作る人が、開始時刻の部のリストから 1 つ選びます',
    menu_lists_empty: '先にメニューリストを作ってください',
    menu_lists_max: 'メニューリストは {0} 個まで選べます',
    max_quantity: '1 注文あたりの最大個数（任意）',
    max_quantity_hint: '空欄なら上限なし。1〜100',
    number_range: '{0}〜{1} の数を入力してください',
    content_errors: {
      hours_order: '営業時間を確かめてください。終了は開始より後、第2部は第1部の終了以降にします。',
      no_open_day: '受け付けるときは、営業する曜日を 1 つ以上選んでください。',
      menu_list_required: '受け付けるときは、メニューリストを選んでください。',
      part2_menu_list_required: '第2部の営業時間があるときは、第2部のメニューリストも選んでください。',
      field_not_allowed: '入力内容に不備があります。',
      days_before: '注文期限の日数が長すぎます。',
    },
    save: '保存する',
  },
  orders: {
    title: '注文一覧',
    order_count: '{0} 個',
    event_max_people: '{0} 人',
    organizer_specified: '主催者指定',
    table_header: ['イベント名', '開始日時', '注文期限', '開催場所', '定員数', '注文個数', '注文金額', 'ステータス'],
  },
  order_detail: {
    event_id: '【イベントID】 {0}',
    event_name: '【イベント名】 {0}',
    event_url: '【イベントURL】 {0}',
    event_date: '【配送日時】 {0} 〜 {1}',
    event_date_specified: '【配送日時】 {0} 〜 {1}（主催者が指定した受取時刻です）',
    event_date_takeout: '【受け取り日時】 {0}',
    event_date_eatin: '【来店日時】 {0} 〜 {1}',
    order_limit: '【注文期限】 {0}',
    order_limit_organizer_specified: '【注文期限】 {0}（主催者指定。お店の設定による注文期限: {1}）',
    event_address: '【開催場所】 {0}',
    event_max_people: '【定員数】 {0} 人',
    minimum_participants_count: '【最小催行人数】 {0} 人',
    minimum_participants_judgment_date: '【最小催行人数の判断日】 {0}',
    minimum_participants_note: '※注文期限の {0} 日前の時点で、参加者が {1} 人以下の場合、イベントを自動で中止します。',
    community_name: '【コミュニティ名】 {0}',
    cancel_reason_label: '【キャンセル理由】',
    organizer_fullname: '【担当者名】 {0}',
    organizer_company: '【会社名】 {0}',
    organizer_phone_personal: '【電話番号(個人)】 {0}',
    organizer_phone_company: '【電話番号(会社)】 {0}',
    organizer_email: '【メールアドレス】 {0}',
    organizer_memo: '【配送メモ】 {0}',
    organizer_memo_takeout: '【受け取りについて】 {0}',
    organizer_memo_eatin: '【お店への相談事項】 {0}',
    accept_or_decline: '予約を承認しますか？',
    accept_order: '予約内容を承認する',
    decline_order: '予約内容の変更を依頼する',
    send_email_message: 'お店から主催者へのメッセージ',
    accept_order_sample: 'ご予約ありがとうございます。ご指定のお時間にお届けいたしますので、よろしくお願いします。',
    decline_order_sample:
      '誠に恐れ入りますが、当店においては当日の対応が難しい状況です。\n開催日程や店舗の変更をご検討いただけますと幸いです。どうぞよろしくお願いいたします。',
    send_email: '主催者へメッセージを送信する',
    order_detail: '注文内容',
    menu_name: 'メニュー名',
    option: 'オプション',
    no_option: 'ー',
    menu_price: '金額',
    user_name: '名前',
    order_date: '注文日時',
    subtotal: 'メニュー別小計',
    order_count: '個数',
    unit_price: '単価',
    subtotal_price: '小計',
    total: '合計',
    total_count: '合計個数',
    total_price: '合計金額',
    email_sent: 'メールを送信しました',
    names_sheet_print_button: 'お名前シートをダウンロード',
    names_sheet_print_button_desc:
      '※お名前シートの記載について、詳細は <a href="https://docs.google.com/presentation/d/1TJF92qrL1x8b-k3sYiVtmcOJ4YZNof4l5IYmXJIMQsg/edit#slide=id.g2ffdee5a4fe_13_22" target="_blank">店舗マニュアル</a> を確認ください。',
    names_sheet_download_error: 'お名前シートのダウンロードに失敗しました',
    confirm_accept_dialog: {
      title: '予約承認',
      message:
        '予約を承認しますか？<br />承認後はキャンセルやメニュー内容の変更ができません。<br />メニューの内容を変更する場合は、予約承認前にご対応ください。',
      close: '閉じる',
      submit: '予約承認を確定する',
    },
    confirm_decline_dialog: {
      title: '予約の変更依頼',
      message: '予約内容の変更を依頼しますか？必要事項はメッセージ欄に記載してください。',
      close: '閉じる',
      submit: '予約を変更依頼する',
    },
  },
  menu_card: {
    sold_out: '売り切れ',
    in_stock: '販売中',
    limited_edition: '【販売期間】{0}〜{1}',
  },
  menu_edit_card: {
    name: 'メニュー名称',
    description: '説明文',
    price: '税込価格',
    image: 'メニュー画像',
    image_hint: '※画像サイズは600x600推奨です',
    sold_out: '売り切れ',
    in_stock: '販売中',
    sold_out_sync_notice: '売り切れを設定できます。注文受付中の全イベントに数秒で反映されます',
    limited_edition: '販売期間',
    limited_edition_hint: '販売期間を設定すると、イベント開催日が販売期間内のときのみ注文できます。',
    date_start: '開始日',
    date_end: '終了日',
    close: '閉じる',
    submit: '保存する',
    error_date_range_incomplete: '開始日と終了日は両方設定するか、両方未設定にしてください。',
    error_date_range_invalid: '開始日は終了日より前の日付を設定してください。',
    limit_per_event_section: '限定食数',
    limit_per_event: '1イベントあたりの限定食数',
    limit_per_event_placeholder: '無制限',
    limit_per_event_hint:
      '1つのイベントで受け付ける上限の食数です。すでに注文受付中のイベントには反映されません。変更を反映するには、イベントを差し戻してから再度予約承認してください。',
    error_limit_per_event: '1〜1000の整数を入力してください',
    options: '設定するオプション',
    options_empty: '先にオプションを作成してください',
    error_min_total: '選べる組み合わせの合計が1円未満です',
    error_missing_option: '削除されたオプションが付いています。付け直してから保存してください',
  },
  option_edit_card: {
    name: 'オプション名',
    description: '説明',
    selection: '選択方法',
    selection_single: '単一',
    selection_multiple: '複数',
    selection_hint:
      '「単一」は1つだけ選べます。大盛りと中盛りのサイズや、ドリンクセットなどです。\n「複数」は同時にいくつか選べます。カレーの追加トッピングなどです。',
    required: '必須',
    optional: '任意',
    required_hint: '「必須」をオンにすると選ばないと注文できません。オフなら選ばなくても注文できます。',
    items: '項目',
    item_name: '項目名',
    price_delta: '金額差分',
    add_item: '項目を追加',
    remove_item: '削除',
    close: '閉じる',
    submit: '保存する',
    error_duplicate_item_name: '項目名が重複しています',
    error_item_count: '項目は1〜20件にしてください',
    error_price_delta: '金額差分は -10000〜10000 の整数にしてください',
  },
  menu_list_edit_card: {
    name: 'リスト名',
    name_hint: '例: 平日ランチ、ディナーコース',
    selected_menus: 'リストに入れるメニュー（この順に表示されます）',
    selected_empty: '下の一覧からメニューを選んでください',
    all_menus: 'メニュー一覧',
    no_menus: 'メニューがありません。先に「メニュー設定」でメニューを登録してください。',
    move_up: '上へ',
    move_down: '下へ',
    remove: 'リストから外す',
    error_menu_required: 'メニューを1つ以上選んでください',
    menu_limit: 'メニューは{0}品まで入れられます',
    close: '閉じる',
    submit: '保存する',
  },
  community: {
    submit: '設定',
    create: 'コミュニティを新規作成する',
    create_confirm_dialog: {
      title: 'コミュニティを新規作成しますか？',
      message: `<ul><li>コミュニティ作成後、イベントページ作成などの機能が利用可能となります。</li>
                      <li>詳しくは <a href="https://bit.ly/3S3L8Sv" target="_blank" rel="noopener noreferrer">コミュニティガイド</a> および <a href="${LEGAL_URLS.terms}" target="_blank" rel="noopener noreferrer">利用規約</a> をご確認ください。</li>
                      <li>ご不明点ありましたらサポートまで <a href="https://forms.gle/z9L88Dq7vDKwbvxMA" target="_blank" rel="noopener noreferrer">お問い合わせ</a> ください。</li></ul>`,
      submit: '申請する',
    },
    new_community_dialog: {
      title1: 'コミュニティの新規作成について',
      message1: `<ul><li>「コミュニティID」「コミュニティ名」「コミュニティ詳細」「カバー画像」「アイコン画像」など入力してください。</li>
                       <li>コミュニティの「運営者情報」「利用目的」などについては、コミュニティページには表示されません。</li>
                       <li>コミュニティ作成後、イベント作成などの機能が利用可能となります。</li></ul>`,
      title2: '禁止事項について',
      message2: `<ul><li>マルチ商法、ネットワークビジネス、宗教活動等の勧誘、過度な営業行為は禁止です。</li>
                       <li>報告を受け次第、アカウント停止とさせていただきます。</li>
                       <li>また、反社会的勢力等であるか、反社会的勢力等との何らかの交流若しくは関与を行っていると当社が判断した場合もアカウント停止とさせていただきます。</li>
                       <li>健全なコミュニティ運営を目指し、ご理解とご協力をお願いいたします。</li></ul>
                       <br />
                    <ul><li>詳しくは <a href="https://bit.ly/3S3L8Sv" target="_blank">コミュニティガイド</a> および <a href="${LEGAL_URLS.terms}" target="_blank" rel="noopener noreferrer">利用規約</a> をご確認ください。</li>
                        <li>ご不明点ありましたらサポートまで <a href="https://forms.gle/z9L88Dq7vDKwbvxMA" target="_blank">お問い合わせ</a> ください。</li></ul>`,
    },
    created: 'コミュニティを作成しました',
    saved: 'コミュニティ情報を更新しました',
    error: 'エラーが発生しました',
  },
  // Overwrite the default message
  community_edit: {
    title: '店舗主催設定（コミュニティ設定)',
  },
  event: {
    user_event_page: 'イベントページ',
    save_draft: '下書き保存',
    update: '更新',
    apply: '申請する',
    created: 'イベントを作成しました',
    updated: 'イベントを更新しました',
    error: 'エラーが発生しました',
    new: '店舗主催のイベントを作成する',
  },
  alert: {
    make_shop: '先に店舗情報を登録してください',
    make_community_account: '先にコミュニティを作成してください',
    invalid_account:
      '別店舗のアカウントでログインしています。正しいアカウントでログインしなおした上で、改めてご確認ください。',
  },
}
