::  sigils: draw sigils with see-through layers over your own background.
::  all drawing happens in the page; the agent serves it and keeps saved designs.
::
::    GET    /apps/sigils/api/designs           -> [meta, ...]
::    GET    /apps/sigils/api/design/<id>       -> the design
::    POST   /apps/sigils/api/design/<id>       <- the design, up to 12 MB
::    POST   /apps/sigils/api/meta/<id>         <- name, time, thumbnail
::    DELETE /apps/sigils/api/design/<id>
::
::    POST   /apps/sigils/api/public/<on|off>        open or close /sigils
::    POST   /apps/sigils/api/face                   <- profile picture bytes
::    DELETE /apps/sigils/api/face
::
::  and for anyone, logged in or not:
::    GET    /sigils          the maker, with nothing of ours in it, if it's open
::    GET    /sigils/me/<id>  the profile picture, open or not: other ships fetch
::                            it. <id> only changes the address, so that a new
::                            picture isn't mistaken for the old one
::
::  a design holds its picture, so it is kept as opaque bytes and never parsed
::  here. only the small meta is checked, because the list is built from it.
::
/+  default-agent, dbug, server, fresh
|%
+$  versioned-state  $%(state-0)
+$  design   [meta=(unit @t) body=octs]
+$  state-0  [%0 designs=(map @ta design) open=_| face=(unit [type=@t =octs])]
+$  card  card:agent:gall
++  max-body   12.582.912
++  max-face   2.097.152
++  max-meta   98.304
++  max-saved  200
--
%-  agent:dbug
=|  state-0
=*  state  -
^-  agent:gall
|_  =bowl:gall
+*  this  .
    def   ~(. (default-agent this %|) bowl)
++  on-init
  ^-  (quip card _this)
  :_  this
  :~  [%pass /eyre/connect %arvo %e %connect [~ /apps/sigils] dap.bowl]
      [%pass /eyre/connect/public %arvo %e %connect [~ /sigils] dap.bowl]
  ==
++  on-save  !>(state)
++  on-load  |=(old=vase `this(state !<(versioned-state old)))
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  ?.  ?=(%handle-http-request mark)  (on-poke:def mark vase)
  =+  !<([eyre-id=@ta req=inbound-request:eyre] vase)
  ::  only our own eyre may say that a request is logged in
  ::
  ?>  |(!authenticated.req =(src our):bowl)
  =/  give
    |=  p=simple-payload:http
    (give-simple-payload:app:server eyre-id (~(send fresh bowl req) p))
  =/  full=(list @t)  site:(parse-request-line:server url.request.req)
  =/  pub=?  ?=([%sigils *] full)
  ?.  |(pub authenticated.req)
    [(give (login-redirect:gen:server request.req)) this]
  =/  site=(list @t)
    ?:  ?=([%sigils *] full)     t.full
    ?:  ?=([%apps %sigils *] full)  t.t.full
    /nowhere
  =?  site  ?=([%$ ~] site)  ~  ::  /apps/sigils/ is the front page too (Glurff asks for it)
  =/  base=path  /(scot %p our.bowl)/[q.byk.bowl]/(scot %da now.bowl)
  =/  file
    |=  =path
    ^-  octs
    (as-octs:mimes:html .^(@t %cx (weld base path)))
  =/  ok
    |=  [type=@t =octs]
    ^-  simple-payload:http
    [[200 ~[['content-type' type] ['cache-control' 'no-cache']]] `octs]
  =/  code  |=(n=@ud `simple-payload:http`[[n ~] ~])
  =/  method  method.request.req
  =/  body  body.request.req
  ::  the page, told where it is and who it's for
  ::
  =/  page
    ^-  @t
    =/  host  (get-header:http 'host' header-list.request.req)
    =/  safe
      |=  h=@t
      %+  levy  (trip h)
      |=(c=@ |(&((gte c 'a') (lte c 'z')) &((gte c 'A') (lte c 'Z')) &((gte c '0') (lte c '9')) =(c '.') =(c '-') =(c ':')))
    =/  tags=@t
      ?.  &(pub ?=(^ host) (safe u.host))  ''
      =/  at  (rap 3 ?:(secure.req 'https://' 'http://') u.host '/sigils' ~)
      %+  rap  3
      :~  '<meta property="og:title" content="Sigils"><meta name="description" property="og:description" content="Make a sigil for any Urbit ship, with see-through parts and your own background."><meta property="og:url" content="'
          at  '"><meta property="og:image" content="'  at  '/icon">'
      ==
    =/  txt=tape  (trip .^(@t %cx (weld base /web/index/html)))
    %-  crip
    |-  ^-  tape
    ?~  txt  ~
    ?.  ?=([%'@' ?(%'B' %'S' %'P' %'H') *] txt)  [i.txt $(txt t.txt)]
    %+  weld
      ^-  tape
      ?-  i.t.txt
        %'B'  ?:(pub "/sigils" "/apps/sigils")
        %'S'  (scow %p our.bowl)
        %'P'  ?:(open "yes" "no")
        %'H'  (trip tags)
      ==
    $(txt t.t.txt)
  ::  strangers get the page's own files and the profile picture, never the api
  ::
  ?:  &(pub ?=([%me @ ~] site))
    ?~  face  [(give not-found:gen:server) this]
    :_  this
    %-  give
    :_  `octs.u.face
    [200 ~[['content-type' type.u.face] ['cache-control' 'public, max-age=86400'] ['access-control-allow-origin' '*'] ['x-content-type-options' 'nosniff']]]
  ?:  &(pub |(!open ?=([%api *] site)))
    [(give not-found:gen:server) this]
  ?+    site  [(give not-found:gen:server) this]
      ~           [(give (ok 'text/html' (as-octs:mimes:html page))) this]
      [%app ~]    [(give (ok 'text/javascript' (file /web/app/js))) this]
      [%draw ~]   [(give (ok 'text/javascript' (file /web/draw/js))) this]
      [%sigil ~]
    :_  this
    %-  give
    :_  `(file /web/sigil/js)
    [200 ~[['content-type' 'text/javascript'] ['cache-control' 'max-age=604800']]]
      [%style ~]  [(give (ok 'text/css' (file /web/style/css))) this]
      [%icon ~]   [(give (ok 'image/png' (file /web/icon/png))) this]
  ::
      [%fonts ?(%jetbrains %sharetech) ~]
    :_  this
    %-  give
    :-  [200 ~[['content-type' 'font/woff2'] ['cache-control' 'max-age=604800']]]
    `.^(octs %cx (weld base /web/fonts/[i.t.site]/woff2))
  ::
      [%api %designs ~]
    =/  metas=(list @t)  (murn ~(val by designs) |=(d=design meta.d))
    =/  out=@t
      %+  rap  3
      ^-  (list @t)
      :-  '['
      |-  ^-  (list @t)
      ?~  metas  [']' ~]
      ?~  t.metas  [i.metas ']' ~]
      [i.metas ',' $(metas t.metas)]
    [(give (ok 'application/json' (as-octs:mimes:html out))) this]
  ::
      [%api %public ?(%on %off) ~]
    ?.  ?=(%'POST' method)  [(give (code 405)) this]
    [(give (code 204)) this(open =(%on i.t.t.site))]
  ::
      [%api %face ~]
    ?+    method  [(give (code 405)) this]
        %'DELETE'  [(give (code 204)) this(face ~)]
        %'POST'
      ?~  body  [(give (code 400)) this]
      ?:  (gth p.u.body max-face)  [(give (code 413)) this]
      =/  type=@t  (fall (get-header:http 'content-type' header-list.request.req) '')
      ?.  ?=(?(%'image/png' %'image/jpeg') type)  [(give (code 415)) this]
      [(give (code 204)) this(face `[type u.body])]
    ==
  ::
      [%api %design @ ~]
    =/  id=@ta  i.t.t.site
    =/  had  (~(get by designs) id)
    ?+    method  [(give (code 405)) this]
        %'GET'
      ?~  had  [(give not-found:gen:server) this]
      [(give (ok 'application/json' body.u.had)) this]
    ::
        %'DELETE'
      [(give (code 204)) this(designs (~(del by designs) id))]
    ::
        %'POST'
      ?~  body  [(give (code 400)) this]
      ?.  ((sane %ta) id)  [(give (code 400)) this]
      ?:  (gth p.u.body max-body)  [(give (code 413)) this]
      ?:  &(?=(~ had) (gte ~(wyt by designs) max-saved))
        [(give (code 409)) this]
      =/  meta=(unit @t)  ?~(had ~ meta.u.had)
      [(give (code 204)) this(designs (~(put by designs) id [meta u.body]))]
    ==
  ::
      [%api %meta @ ~]
    =/  id=@ta  i.t.t.site
    ?.  ?=(%'POST' method)  [(give (code 405)) this]
    =/  had  (~(get by designs) id)
    ?~  had  [(give not-found:gen:server) this]
    ?~  body  [(give (code 400)) this]
    ?:  (gth p.u.body max-meta)  [(give (code 413)) this]
    ?~  (de:json:html q.u.body)  [(give (code 400)) this]
    [(give (code 204)) this(designs (~(put by designs) id u.had(meta `q.u.body)))]
  ==
++  on-watch
  |=  =path
  ?:  ?=([%http-response @ ~] path)  `this
  (on-watch:def path)
++  on-arvo
  |=  [=wire =sign-arvo]
  ?.  ?=([%eyre %connect *] wire)  (on-arvo:def wire sign-arvo)
  `this
++  on-peek   on-peek:def
++  on-agent  on-agent:def
++  on-leave  on-leave:def
++  on-fail   on-fail:def
--
