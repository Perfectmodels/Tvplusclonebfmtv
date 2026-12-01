ALTER TABLE public.media DROP CONSTRAINT media_imgbb_url_host_check,
ADD CONSTRAINT media_imgbb_url_host_check CHECK (
  CASE WHEN bucket = 'lws-mysql' THEN
    imgbb_url IS NOT NULL
    AND path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    AND imgbb_url = 'https://www.tvplusafrique.com/tvplus-media/index.php?id=' || path
  ELSE imgbb_url IS NULL OR imgbb_url ~ '^https://i[.]ibb[.]co/[A-Za-z0-9/_+.%-]+$'
  END
);
