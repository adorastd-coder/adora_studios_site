(function(){
  const fallbackPosts = [
    {
      slug:'why-most-ad-audits-miss-the-point',
      title:'Why most ad audits miss the point',
      date:'2026-05-10',
      excerpt:'Expert guidance on systems, campaigns, and conversion optimization.',
      body:'Most ad audits focus on surface-level metrics. The real value comes from checking the offer, tracking, targeting, creative, and follow-up path together.'
    },
    {
      slug:'meta-vs-google-for-small-business',
      title:'Meta vs Google for small business',
      date:'2026-05-09',
      excerpt:'Practical strategies to scale businesses using performance marketing.',
      body:'Meta is usually stronger for creating demand and testing angles. Google Search is usually stronger when buyers are already searching for the exact service.'
    },
    {
      slug:'five-hooks-that-triple-ctr',
      title:'5 ad hooks worth testing',
      date:'2026-05-08',
      excerpt:'Actionable insights on paid ads, AI automation, and digital growth.',
      body:'Specificity, urgency, local relevance, proof, and pain-point clarity are the first hooks worth testing before making ads more complicated.'
    }
  ];

  const state = {posts:[]};
  const grid = document.getElementById('blogGrid');
  const status = document.getElementById('blogStatus');
  const postView = document.getElementById('postView');
  const config = window.VRIXO_BLOG_CONFIG || {};
  const hero = document.querySelector('.page-hero');
  const metaDescription = document.querySelector('meta[name="description"]');
  const journalTitle = document.title;
  const journalDescription = metaDescription ? metaDescription.getAttribute('content') : '';
  let listMessage = '';
  let listError = false;

  function escapeHTML(value){
    return String(value || '').replace(/[&<>"']/g,function(char){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];
    });
  }

  

  function slugFromName(name){
    return String(name || '').replace(/^\d{4}-\d{2}-\d{2}-/,'').replace(/\.md$/,'').toLowerCase();
  }

  function parseFrontMatter(markdown, fallbackSlug){
    const match = markdown.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
    const data = {};
    let body = markdown;
    if(match){
      body = match[2].trim();
      match[1].split(/\r?\n/).forEach(function(line){
        const pair = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
        if(!pair)return;
        const key = pair[1].trim();
        const value = pair[2].trim().replace(/^['"]|['"]$/g,'');
        data[key] = value;
      });
    }
    return {
      slug:data.slug || fallbackSlug,
      title:data.title || 'Untitled post',
      date:data.date || '',
      image:data.image || '',
      excerpt:data.excerpt || body.replace(/[#*_>`-]/g,'').slice(0,150),
      body:body
    };
  }

  function formatDate(value){
    if(!value)return 'Vrixo notes';
    const date = new Date(value);
    if(Number.isNaN(date.getTime()))return value;
    return date.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
  }

  function safeURL(value){
    if(!value)return '';
    try{
      const url = new URL(String(value),location.href);
      return /^https?:$/.test(url.protocol) ? url.href : '';
    }catch(error){return '';}
  }
  
  // Render supported Markdown as escaped HTML. Never insert author-supplied raw HTML.
  function inlineMarkdown(value){
    const tokens = /\[([^\]\n]+)\]\(([^)\n]+)\)|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|`([^`\n]+)`/g;
    let out = '', cursor = 0, match;
    while((match=tokens.exec(value))){
      out += escapeHTML(value.slice(cursor,match.index));
      if(match[1]){
        const url=safeURL(match[2]);
        out += url ? '<a href="'+escapeHTML(url)+'">'+escapeHTML(match[1])+'</a>' : escapeHTML(match[1]);
      }else if(match[3] || match[4]){
        out += '<strong>'+escapeHTML(match[3] || match[4])+'</strong>';
      }else if(match[5]){
        out += '<em>'+escapeHTML(match[5])+'</em>';
      }else{
        out += '<code>'+escapeHTML(match[6])+'</code>';
      }
      cursor=tokens.lastIndex;
    }
    return out+escapeHTML(value.slice(cursor));
  }

  function markdownToHTML(markdown){
    const blocks=[], paragraph=[];
    let listType='', listItems=[];
    function flushParagraph(){
      if(paragraph.length)blocks.push('<p>'+inlineMarkdown(paragraph.join(' '))+'</p>');
      paragraph.length=0;
    }
    function flushList(){
      if(listType)blocks.push('<'+listType+'>'+listItems.map(function(item){return '<li>'+inlineMarkdown(item)+'</li>';}).join('')+'</'+listType+'>');
      listType='';listItems=[];
    }
    String(markdown || '').replace(/\r\n?/g,'\n').split('\n').forEach(function(line){
      const trimmed=line.trim();
      if(!trimmed){flushParagraph();flushList();return;}
      const heading=trimmed.match(/^(#{1,6})\s+(.+)$/);
      if(heading){
        flushParagraph();flushList();
        const level=Math.max(2,heading[1].length);
        blocks.push('<h'+level+'>'+inlineMarkdown(heading[2])+'</h'+level+'>');
        return;
      }
      const unordered=trimmed.match(/^[-*+]\s+(.+)$/);
      const ordered=trimmed.match(/^\d+[.)]\s+(.+)$/);
      if(unordered || ordered){
        flushParagraph();
        const type=unordered ? 'ul' : 'ol';
        if(listType && listType!==type)flushList();
        listType=type;listItems.push((unordered || ordered)[1]);return;
      }
      flushList();
      if(trimmed[0]==='>' && trimmed[1]===' '){
        flushParagraph();blocks.push('<blockquote>'+inlineMarkdown(trimmed.slice(2))+'</blockquote>');return;
      }
      paragraph.push(trimmed);
    });
    flushParagraph();flushList();
    return blocks.join('');
  }

  async function fetchPostsFromGitHub(){
    if(!config.owner || !config.repo || /YOUR_/i.test(config.owner + config.repo)){
      throw new Error('Blog repository is not configured yet.');
    }
    const branch = config.branch || 'main';
    const postsPath = config.postsPath || '_posts';
    const apiURL = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${postsPath}?ref=${encodeURIComponent(branch)}`;
    const listResponse = await fetch(apiURL,{headers:{'Accept':'application/vnd.github+json'}});
    if(!listResponse.ok)throw new Error('Could not load posts from GitHub.');
    const files = (await listResponse.json()).filter(function(file){
      return file.type === 'file' && /\.md$/i.test(file.name);
    });
    const posts = await Promise.all(files.map(async function(file){
      const rawResponse = await fetch(file.download_url);
      if(!rawResponse.ok)throw new Error('Could not load '+file.name);
      return parseFrontMatter(await rawResponse.text(),slugFromName(file.name));
    }));
    return posts.sort(function(a,b){return new Date(b.date || 0) - new Date(a.date || 0);});
  }

  function renderList(posts, message, isError){
    state.posts = posts;
    listMessage = message || '';
    listError = Boolean(isError);
    grid.innerHTML = posts.map(function(post){
      const image = safeURL(post.image);
      return `<a class="blog-card" href="#post/${encodeURIComponent(post.slug)}">
        ${image ? '<div class="blog-card-img"><img src="'+escapeHTML(image)+'" alt="'+escapeHTML(post.title)+'" loading="lazy"></div>' : ''}
        <div>
          <time datetime="${escapeHTML(post.date)}">${escapeHTML(formatDate(post.date))}</time>
          <h2>${escapeHTML(post.title)}</h2>
          <p>${escapeHTML(post.excerpt)}</p>
        </div>
      </a>`;
    }).join('');
  }

  function showIndex(notFound){
    document.title = journalTitle;
    if(metaDescription)metaDescription.setAttribute('content',journalDescription || '');
    postView.hidden = true;
    postView.innerHTML = '';
    grid.hidden = false;
    if(hero)hero.hidden = false;
    const message = notFound ? 'That article could not be found. Browse the available insights below.' : listMessage;
    status.hidden = !message;
    status.className = notFound || listError ? 'blog-status is-error' : 'blog-status';
    status.textContent = message;
  }

  function renderPostFromHash(){
    const match = location.hash.match(/^#post\/(.+)$/);
    if(!match){
      showIndex(false);
      return;
    }
    let slug;
    try { slug = decodeURIComponent(match[1]); } catch(error) { showIndex(true); return; }
    const post = state.posts.find(function(item){return item.slug === slug;});
    if(!post){showIndex(true);return;}
    document.title = `${post.title} | Vrixo Studio`;
    if(metaDescription)metaDescription.setAttribute('content',post.excerpt || journalDescription || '');
    status.hidden = true;
    grid.hidden = true;
    if(hero)hero.hidden = true;
    postView.hidden = false;
    const image = safeURL(post.image);
    postView.innerHTML = `<a class="post-back" href="#insights">Back to insights</a>
      <time datetime="${escapeHTML(post.date)}">${escapeHTML(formatDate(post.date))}</time>
      <h1 tabindex="-1">${escapeHTML(post.title)}</h1>
      <div class="post-body">${image ? '<img src="'+escapeHTML(image)+'" alt="'+escapeHTML(post.title)+'" loading="lazy">' : ''}${markdownToHTML(post.body)}</div>`;
    const heading=postView.querySelector('h1');
    window.scrollTo({top:0,behavior:'auto'});
    if(heading)heading.focus({preventScroll:true});
  }

  async function init(){
    // The current published articles remain available when GitHub is rate-limited/offline.
    renderList(fallbackPosts,'',false);
    renderPostFromHash();
    try{
      const posts = await fetchPostsFromGitHub();
      if(posts.length){
        renderList(posts,'',false);
        renderPostFromHash();
      }
    }catch(error){
      // Keep the already-rendered local articles instead of replacing them with a loading error.
    }
  }

  window.addEventListener('hashchange',renderPostFromHash);
  if(document.readyState === 'loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
