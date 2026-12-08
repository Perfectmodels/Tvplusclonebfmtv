# Editorial media release

No new secret or Blob store. Existing service-role-only Vault RPC resolves the ImgBB key server-side. Existing authenticated media and storage RLS remain in force. Upload public editorial covers only; do not send confidential images. A definitive rejection or unavailable key uses existing media Storage. Ambiguous external errors are surfaced instead of duplicating uploads. ImgBB has no documented deletion API; a failed metadata insert after a successful upload can leave an orphan.

Test after explicit deployment approval with a permitted editor: open new article; load categories; expand library; paginate; upload a non-sensitive test cover; confirm row and public URL, save draft, edit and recrop; verify publication permissions and public article rendering; test rejection for unprivileged user and invalid file. Check ImgBB response format and Storage fallback. Test mobile. No production upload performed during preparation.
