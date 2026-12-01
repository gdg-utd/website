/* eslint-disable @typescript-eslint/no-require-imports -- Isolated HTTP service double for browser tests. */
const http = require('node:http');
const { createHmac, randomUUID } = require('node:crypto');
const ids = { member:'11111111-1111-4111-8111-111111111111', admin:'22222222-2222-4222-8222-222222222222', reviewer:'33333333-3333-4333-8333-333333333333' };
const originalPassword = 'BrowserTest123!';
const fixtureDate = '2026-01-01T00:00:00Z';
const schema = {sections:[{id:'about',title:'About you',fields:[
  {id:'motivation',type:'long_text',label:'Why would you like to join?',required:true,max_length:1000},
  {id:'areas',type:'multiple_choice',label:'Interests',required:true,options:[{value:'web',label:'Web development'},{value:'mobile',label:'Mobile development'}]},
  {id:'agreement',type:'checkbox',label:'Agreement: I will attend team meetings.',required:true},
]}]};
const opening = {id:1,slug:'sprint-mentee',title:'SPRINT mentee',eyebrow:'SPRINT PROGRAM',description:'Build with a team and mentor.',status:'open',opens_at:null,closes_at:null,form_version:1,form_schema:schema,accent:'blue',created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'};
function createBackend() {
  let state;
  const accounts = new Map();
  let heldRequests=[];
  function createAccount({ email, password, name, id = randomUUID(), confirmedAt = null }) {
    const account = { id, email, password, confirmedAt, name };
    accounts.set(email, account);
    state.profiles[id] = {
      id, ...name, degree: null, major: null, net_id: null, personal_email: null,
      linkedin_url: null, github_url: null, portfolio_url: null, onboarding_completed_at: null,
    };
    return account;
  }
  function reset(options={}) {
    state = {profiles:{},resumes:{},applications:[],events:[],quotas:{},unexpected:[],...options};
    accounts.clear();
    for (const [role, id] of Object.entries(ids)) {
      createAccount({
        id, email: `${role}@utdallas.edu`, password: originalPassword,
        name: { first_name: 'Browser', last_name: role }, confirmedAt: fixtureDate,
      });
      Object.assign(state.profiles[id], {
        degree: 'Bachelor of Science', major: 'Computer Science',
        net_id: 'abc123456', onboarding_completed_at: fixtureDate,
      });
    }
    createAccount({
      email: 'unconfirmed@utdallas.edu', password: originalPassword,
      name: { first_name: 'Browser', last_name: 'unconfirmed' },
    });
    if (options.submitted) state.applications=[application({submission_state:'submitted',responses:{motivation:'A synthetic application for browser review.',areas:['web'],agreement:true}})];
    if (options.offer) state.applications=[application({id:9,submission_state:'submitted',published_decision:'accepted',responses:{agreement:true},application_rsvps:{status:'awaiting_response',deadline_at:new Date(Date.now()+3600000).toISOString(),responded_at:null}})];
  }
  function user(account) {
    return {
      id: account.id, email: account.email, email_confirmed_at: account.confirmedAt,
      aud: 'authenticated', role: 'authenticated', created_at: fixtureDate,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: account.name, identities: [{ id: account.id }],
    };
  }
  function session(account) {
    const payload={sub:account.id,email:account.email,aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600,iat:Math.floor(Date.now()/1000),session_id:'44444444-4444-4444-8444-444444444444',iss:'http://127.0.0.1:4319/auth/v1'};
    const part=(x)=>Buffer.from(JSON.stringify(x)).toString('base64url');
    const unsigned=part({alg:'HS256',typ:'JWT'})+'.'+part(payload);
    const access_token=unsigned+'.'+createHmac('sha256','only-local-fixtures').update(unsigned).digest('base64url');
    return {access_token,refresh_token:`refresh-${account.id}`,token_type:'bearer',expires_in:3600,user:user(account)};
  }
  function application(values={}) {return {id:1,opening_id:1,applicant_id:ids.member,applicant_first_name:'Browser',applicant_last_name:'member',applicant_email:'member@utdallas.edu',submission_state:'draft',published_decision:'undecided',form_version:1,form_schema_snapshot:schema,responses:{},submitted_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z',application_openings:opening,application_rsvps:null,...values};}
  reset();
  return http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1:4319');
    res.setHeader('Content-Type','application/json');
    res.setHeader('Access-Control-Allow-Origin','http://localhost:3100');
    res.setHeader('Access-Control-Allow-Headers','authorization,apikey,content-type,x-client-info,x-supabase-api-version');
    if(req.method==='OPTIONS'){res.end();return;}
    const chunks=[];for await (const chunk of req)chunks.push(chunk);
    const bytes=Buffer.concat(chunks);
    const raw=bytes.toString();
    let body;try{body=raw?JSON.parse(raw):{};}catch{body={};}
    const send=(data,status=200)=>{res.statusCode=status;res.end(JSON.stringify(data));};
    const error=(message,status=400,code='test_error')=>send({message,msg:message,code,error_code:code},status);
    let account;
    try {
      const claims=JSON.parse(Buffer.from((req.headers.authorization??'').replace('Bearer ','').split('.')[1],'base64url'));
      const candidate = accounts.get(claims.email);
      if (candidate?.confirmedAt && candidate.id === claims.sub) account = candidate;
    } catch {}
    const role = Object.keys(ids).find(key => ids[key] === account?.id);
    if(url.pathname==='/__reset'){reset(body);send({ok:true});return;}
    if(url.pathname==='/__release'){const requests=heldRequests;heldRequests=[];state.holdTables=[];requests.forEach(resolve=>resolve());send({ok:true});return;}
    if(url.pathname==='/__state'){send(state);return;}
    if(url.pathname==='/auth/v1/token') {
      const loginAccount = accounts.get(body.email?.toLowerCase());
      if(!loginAccount || body.password !== loginAccount.password){error('Invalid login credentials',400,'invalid_credentials');return;}
      if(!loginAccount.confirmedAt){error('Email not confirmed',400,'email_not_confirmed');return;}
      send(session(loginAccount));return;
    }
    if(url.pathname==='/auth/v1/user') {
      if(!account){error('Session missing',401);return;}
      if(req.method==='PUT') {
        if(body.password===account.password){error('New password should be different from the old password.',422,'same_password');return;}
        account.password=body.password;
      }
      send(user(account));return;
    }
    if(url.pathname==='/auth/v1/signup'){
      const email = body.email?.toLowerCase();
      if (!/^[^@\s]+@utdallas\.edu$/.test(email)) {
        error('Only @utdallas.edu email addresses can create an account.',400);return;
      }
      if (accounts.has(email)) {
        error('User already registered',422,'user_already_exists');return;
      }
      const { first_name, last_name } = body.data;
      const newAccount = createAccount({ email, password: body.password, name: { first_name, last_name } });
      send({user:user(newAccount),session:null});return;
    }
    if(url.pathname==='/auth/v1/verify') {
      if(body.type==='recovery') {
        state.recoveryVerifications=(state.recoveryVerifications??0)+1;
        if(state.usedRecovery){error('Token has expired or is invalid',403,'otp_expired');return;}
        if(body.token_hash==='browser-recovery'){
          state.usedRecovery=true;
          send(session(accounts.get('member@utdallas.edu')));return;
        }
      }
      if (body.type === 'email' && body.token === '123456') {
        const pending = accounts.get(body.email);
        if (pending && !pending.confirmedAt) {
          pending.confirmedAt = new Date().toISOString();
          send(session(pending));return;
        }
      }
      error('Token has expired or is invalid',403,'otp_expired');return;
    }
    if(url.pathname==='/auth/v1/logout'){res.statusCode=204;res.end();return;}
    if(url.pathname==='/auth/v1/resend'){send({});return;}
    if(url.pathname==='/functions/v1/request-password-reset') {
      state.resetNext = body.next;
      const n=state.quotas[body.email]=(state.quotas[body.email]??0)+1;
      if(n>3){send({accepted:false,code:'RESET_LIMIT_REACHED'},429);return;}
      send({accepted:true});return;
    }
    if(url.pathname==='/functions/v1/email-health'){
      if(role!=='admin'){error('Administrator required',403);return;}
      if(state.failEmailHealth){error('Reporting unavailable',503);return;}
      if(state.emailHealthDelayMs) await new Promise(resolve=>setTimeout(resolve,state.emailHealthDelayMs));
      state.healthReads=(state.healthReads??0)+1;
      send(require('./email-health-fixture.cjs')(body.days));return;
    }
    if(url.pathname==='/functions/v1/send-application-email'){send({sent:true});return;}
    const resumeUpload = url.pathname.match(/^\/storage\/v1\/object\/member-resumes\/(.+)$/);
    if (url.pathname === '/functions/v1/resume-storage' && req.method === 'POST') {
      if (!account) {error('Forbidden',401);return;}
      const filename = req.headers['x-resume-filename'];
      if (!filename || !raw.startsWith('%PDF-')) {error('Invalid resume',400);return;}
      const resumePath = account.id + '/' + randomUUID() + '/' + filename + '.pdf';
      state.resumes[resumePath] = bytes;
      send({path:resumePath});return;
    }
    const resumeSign = url.pathname.match(/^\/storage\/v1\/object\/sign\/member-resumes\/(.+)$/);
    const resumeDownload = req.method === 'GET' ? resumeUpload : null;
    if ((resumeSign && req.method === 'POST') || resumeDownload) {
      const resumePath = (resumeDownload ?? resumeSign)[1];
      const ownsResume = account && resumePath.startsWith(account.id + '/');
      const reviewing = ['admin','reviewer'].includes(role) && state.applications.some(
        application => application.submission_state === 'submitted' && application.resume_path === resumePath,
      );
      if (!state.resumes[resumePath] || (!ownsResume && !reviewing)) {error('Not found',404);return;}
      if (resumeDownload) {
        res.setHeader('Content-Type', 'application/pdf');
        res.end(state.resumes[resumePath]);return;
      }
      send({signedURL:'/object/sign/member-resumes/' + resumePath + '?token=fixture'});return;
    }
    if(url.pathname.startsWith('/rest/v1/')) {
      const table=url.pathname.slice('/rest/v1/'.length);
      if(state.holdTables?.includes(table)) await new Promise(resolve=>heldRequests.push(resolve));
      if(table==='rpc/get_staff_access'||table==='rpc/set_staff_access') {
        if(role!=='admin'){error('Administrator access required',403);return;}
        if(!state.staffAccess) state.staffAccess={members:['admin','reviewer'].map(r=>({user_id:ids[r],email:`${r}@utdallas.edu`,name:`Browser ${r}`,role:r,active:true,created_at:'2026-11-04T12:00:00Z'})),events:[]};
        if(table==='rpc/get_staff_access'){send(state.staffAccess);return;}
        const email=body.target_email.toLowerCase().trim();
        const targetRole=email.split('@')[0];
        if(!ids[targetRole]){error('No website account found',400,'P0002');return;}
        if(targetRole==='admin'){error('You cannot change your own access',400,'22023');return;}
        let target=state.staffAccess.members.find(m=>m.email===email);
        const oldRole=target?.active?target.role:null;
        if((body.expected_role==='new'&&target?.active)||(body.expected_role!=='new'&&oldRole!==body.expected_role)){error('Access changed',400,'40001');return;}
        if(!target){target={user_id:ids[targetRole],email,name:`Browser ${targetRole}`,role:body.desired_role,active:true,created_at:new Date().toISOString()};state.staffAccess.members.push(target);}
        target.active=body.desired_role!=='revoked';if(target.active)target.role=body.desired_role;
        state.staffAccess.events.unshift({id:state.staffAccess.events.length+1,target_email:email,actor_email:'admin@utdallas.edu',previous_role:oldRole,new_role:target.active?target.role:null,created_at:new Date().toISOString()});
        send(null);return;
      }
      if(table==='rpc/is_email_blacklisted'){send(false);return;}
      if(table==='rpc/reopen_application') {
        if(role!=='admin'){error('Administrator required',403);return;}
        if(state.failReopen){error('Synthetic reopen failure',500);return;}
        const reason=typeof body.reason==='string'?body.reason.trim():'';
        if(!reason||reason.length>2000){error('Reopening reason required',400);return;}
        const app=state.applications.find(a=>a.id===body.target_application_id&&a.submission_state==='submitted');
        if(app) {
          Object.assign(app,{submission_state:'draft',published_decision:'undecided',submitted_at:null,reopen_reason:reason,application_rsvps:null});
          state.events.unshift({id:state.events.length+1,application_id:app.id,actor_id:ids.admin,event_type:'reopened',details:{reason},created_at:new Date().toISOString()});
        }
        send(Boolean(app));return;
      }
      if(table==='rpc/publish_staged_application_decisions') {
        if(role!=='admin'){error('Administrator required',403);return;}
        const published = [];
        for (const app of state.applications) {
          if (app.opening_id !== body.target_opening_id || app.submission_state !== 'submitted' || app.published_decision !== 'undecided') continue;
          const staged = state.events.find(event => event.application_id === app.id && event.event_type === 'decision_staged');
          const decision = staged?.details?.decision;
          if (decision !== 'accepted' && decision !== 'rejected') continue;
          app.published_decision = decision;
          published.push({application_id:app.id,decision});
        }
        send(published);return;
      }
      if(table==='rpc/get_staff_application_page') {
        if(state.unexpectedStaffPage){send({applications:null,metrics:null});return;}
        const base=Array.from({length:27},(_,i)=>{
          const alternate=state.staffSummary&&i%2===1;
          const staged=state.events.find(e=>e.application_id===i+1&&e.event_type==='decision_staged')?.details?.decision;
          return application({id:i+1,submission_state:'submitted',applicant_last_name:`Applicant ${i+1}`,opening_id:alternate?2:1,application_openings:alternate?{...opening,id:2,slug:'tech-officer',title:'Tech officer'}:opening,published_decision:state.staffSummary?['accepted','rejected','undecided'][i%3]:'undecided',staged_decision:['accepted','rejected'].includes(staged)?staged:null});
        });
        const all=base.filter(a=>(!body.p_position||a.application_openings.slug===body.p_position)&&(!body.p_decision||a.published_decision===body.p_decision||(body.p_decision==='staged'&&a.published_decision==='undecided'&&a.staged_decision))&&(!body.p_q||`${a.applicant_first_name} ${a.applicant_last_name} ${a.applicant_email}`.toLowerCase().includes(body.p_q.toLowerCase())));
        const page=body.p_page??1;
        send({applications:all.slice((page-1)*25,page*25),matched:all.length,page,pageSize:25,stagedCount:base.filter(a=>a.application_openings.slug===body.p_position&&a.published_decision==='undecided'&&a.staged_decision).length,openingExpiredCount:0,metrics:{total:all.length,awaiting:all.filter(a=>a.published_decision==='undecided').length,accepted:all.filter(a=>a.published_decision==='accepted').length,notSelected:all.filter(a=>a.published_decision==='rejected').length},rsvpSummary:{confirmed:0,awaiting:0,released:0,expired:0,readyToRelease:0}});return;
      }
      if(table==='rpc/respond_to_mentee_offer') {
        const app=state.applications.find(a=>a.id===body.target_application_id);
        if(!app||!body.agreements_confirmed){error('Agreements are required');return;}
        app.application_rsvps.status=body.response;
        send([{rsvp_status:body.response,response_recorded_at:new Date().toISOString()}]);return;
      }
      if (table === 'rpc/application_event_actors') {
        const application = state.applications.find(a => a.id === body.target_application_id && a.submission_state === 'submitted');
        const events = ['admin','reviewer'].includes(role) && application
          ? state.events.filter(event => event.application_id === application.id && body.event_ids.includes(event.id))
          : [];
        send(events.map(event => {
          const profile = state.profiles[event.actor_id];
          return { event_id: event.id, actor_name: profile ? `${profile.first_name} ${profile.last_name}` : null };
        }));return;
      }
      if(table==='rpc/application_email_status'){send([{id:1,template_key:'confirmation',status:'sent',attempts:1,next_attempt_at:new Date().toISOString(),last_error:null}]);return;}
      let rows=[];
      if(table==='profiles')rows=Object.values(state.profiles);
      else if(table==='application_admins')rows=['admin','reviewer'].map(r=>({user_id:ids[r],role:r,active:true}));
      else if(table==='application_openings')rows=state.staffSummary?[opening,{...opening,id:2,slug:'tech-officer',title:'Tech officer'}]:[opening];
      else if(table==='applications')rows=state.applications;
      else if(table==='application_events')rows=state.events;
      else if(table==='application_rsvps')rows=[];
      else {state.unexpected.push(`${req.method} ${url.pathname}`);error('Unexpected fixture endpoint',500);return;}
      if(state.failApplicationSave&&table==='applications'&&['POST','PATCH'].includes(req.method)){error('Synthetic application save failure',500);return;}
      if(table==='applications'&&req.method==='GET'&&state.unexpectedDashboardPage){send([null]);return;}
      if(table==='applications'&&req.method==='GET'&&state.failApplicationsRead){error('Private fixture details must never be displayed',500);return;}
      if(table==='profiles'&&state.unexpectedLayout)rows=rows.map(profile=>({...profile,first_name:{privateDetail:'Do not display this fixture'}}));
      if(state.failProfileSave&&table==='profiles'&&req.method==='PATCH'){error('Synthetic save failure',500);return;}
      for(const [key,value]of url.searchParams){if(value.startsWith('eq.'))rows=rows.filter(row=>String(row[key])===value.slice(3));}
      if(table==='applications'&&req.method==='POST'){
        if (!account || account.id !== body.applicant_id) {error('Forbidden',403);return;}
        const profile = state.profiles[account.id];
        const saved = application({
          ...body, id: Math.max(0, ...state.applications.map(row => row.id)) + 1,
          applicant_first_name: profile.first_name, applicant_last_name: profile.last_name,
          applicant_email: account.email,
        });
        state.applications.push(saved);rows=[saved];
      }
      if(table==='application_events'&&req.method==='POST'){const event={...body,id:state.events.length+1,created_at:new Date().toISOString()};state.events.unshift(event);rows=[event];}
      if(req.method==='PATCH')for(const row of rows)Object.assign(row,body,table==='applications'?{updated_at:new Date().toISOString()}:{});
      const single=(req.headers.accept??'').includes('application/vnd.pgrst.object+json');
      send(single?(rows[0]??null):rows);return;
    }
    state.unexpected.push(`${req.method} ${url.pathname}`);
    error('Unexpected fixture endpoint',500);
  });
}
module.exports={createBackend};
