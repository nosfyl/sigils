::  sigil-maker: draw sigils with see-through layers over your own background.
::  all drawing happens in the page; the agent serves it and keeps saved designs.
::
::    GET    /apps/sigil-maker/api/designs           -> [meta, ...]
::    GET    /apps/sigil-maker/api/design/<id>       -> the design
::    POST   /apps/sigil-maker/api/design/<id>       <- the design, up to 12 MB
::    POST   /apps/sigil-maker/api/meta/<id>         <- name, time, thumbnail
::    DELETE /apps/sigil-maker/api/design/<id>
::
::  a design holds its picture, so it is kept as opaque bytes and never parsed
::  here. only the small meta is checked, because the list is built from it.
::
/+  default-agent, dbug, server
|%
+$  versioned-state  $%(state-0)
+$  design   [meta=(unit @t) body=octs]
+$  state-0  [%0 designs=(map @ta design)]
+$  card  card:agent:gall
++  max-body   12.582.912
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
  [%pass /eyre/connect %arvo %e %connect [~ /apps/sigil-maker] dap.bowl]~
++  on-save  !>(state)
++  on-load  |=(old=vase `this(state !<(versioned-state old)))
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  ?.  ?=(%handle-http-request mark)  (on-poke:def mark vase)
  =+  !<([eyre-id=@ta req=inbound-request:eyre] vase)
  =/  give  (cury give-simple-payload:app:server eyre-id)
  ?.  authenticated.req
    [(give (login-redirect:gen:server request.req)) this]
  =/  site=(list @t)
    =/  s  site:(parse-request-line:server url.request.req)
    ?.(?=([%apps %sigil-maker *] s) ~ t.t.s)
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
  ?+    site  [(give not-found:gen:server) this]
      ~           [(give (ok 'text/html' (file /web/index/html))) this]
      [%app ~]    [(give (ok 'text/javascript' (file /web/app/js))) this]
      [%draw ~]   [(give (ok 'text/javascript' (file /web/draw/js))) this]
      [%sigil ~]  [(give (ok 'text/javascript' (file /web/sigil/js))) this]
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
  ?.  ?=([%eyre %connect ~] wire)  (on-arvo:def wire sign-arvo)
  `this
++  on-peek   on-peek:def
++  on-agent  on-agent:def
++  on-leave  on-leave:def
++  on-fail   on-fail:def
--
