sap.ui.define([
    'sap/m/App', 'sap/m/Page', 'sap/m/VBox', 'sap/m/HBox', 'sap/m/Text',
    'sap/m/Title', 'sap/m/Button', 'sap/m/Select', 'sap/ui/core/Item',
    'sap/m/Input', 'sap/m/Table', 'sap/m/Column', 'sap/m/ColumnListItem',
    'sap/m/ObjectStatus', 'sap/m/MessageBox', 'sap/m/MessageToast', 'sap/m/Toolbar',
    'sap/m/ToolbarSpacer', 'sap/m/Dialog', 'sap/m/Label', 'sap/m/IconTabBar', 'sap/m/IconTabFilter', 'sap/m/SearchField', 'sap/m/ProgressIndicator', 'sap/ui/core/Icon', 'sap/m/Panel', 'sap/ui/core/Theming', 'sap/ui/core/HTML', 'sap/m/FlexItemData'
], function (App, Page, VBox, HBox, Text, Title, Button, Select, Item, Input, Table, Column,
    ColumnListItem, ObjectStatus, MessageBox, MessageToast, Toolbar, ToolbarSpacer, Dialog, Label, IconTabBar, IconTabFilter, SearchField, ProgressIndicator, Icon, Panel, Theming, HTML, FlexItemData) {
    'use strict';
    const base = '/odata/v4/otc/';
    const euro = cents => new Intl.NumberFormat('en-AT', {style:'currency', currency:'EUR'}).format(cents / 100);
    async function request(path, data) {
        const response = await fetch(base + path, data === undefined ? {} : {
            method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data)
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error?.message || response.statusText);
        return body.value ?? body;
    }
    function create() {
        let customers = [], products = [], orders = [], selected;
        let busy = false;
        const customer = new Select({width:'16rem'}), product = new Select({width:'16rem'});
        const qty = new Input({type:'Number', value:'1', width:'6rem'});
        const timeline = new HBox({wrap:'Wrap'}).addStyleClass('otcTimeline');
        const detail = new VBox({visible:false}).addStyleClass('otcDetail');
        const heading = new Title({level:'H3'}), total = new Text(), actions = new HBox({wrap:'Wrap'});
        const metrics = new HBox({wrap:'Wrap'}).addStyleClass('otcMetrics');
        const analytics = new HBox({wrap:'Wrap'}).addStyleClass('otcAnalytics');
        const recent = table(['Order','Customer','Status','Total']);
        const alerts = new VBox();
        let invoices = [], summary = {};
        const filters = {};
        const state = status => ({PAID:'Success',APPROVED:'Success',PENDING:'Warning',SHIPPED:'Information',INVOICED:'Information',OPEN:'Warning',CANCELLED:'Error',REJECTED:'Error'}[status] || 'None');
        const statusCell = status => new ObjectStatus({text:status,state:state(status)});
        function panel(title, content) { return new Panel({headerText:title,content:[content]}).addStyleClass('otcPanel'); }
        function searchable(key) {
            const search = new SearchField({placeholder:'Search '+key, width:'18rem', liveChange:()=>renderTables()});
            const sort = new Select({items:[new Item({key:'default',text:'Default order'}),new Item({key:'asc',text:'A–Z'}),new Item({key:'desc',text:'Z–A'})],change:()=>renderTables()});
            filters[key]={search,sort};
            return new HBox({wrap:'Wrap',items:[search,sort]}).addStyleClass('otcToolbar');
        }
        function filtered(key, records, values) {
            const f=filters[key], q=(f?.search.getValue()||'').trim().toLowerCase();
            const rows=records.filter(r=>values(r).join(' ').toLowerCase().includes(q));
            const sort=f?.sort.getSelectedKey();
            if(sort==='asc'||sort==='desc') rows.sort((a,b)=>String(values(a)[0]).localeCompare(String(values(b)[0]))*(sort==='asc'?1:-1));
            return rows;
        }

        function table(headers) {
            return new Table({growing:true, columns:headers.map(h=>new Column({header:new Text({text:h})}))});
        }
        const orderTable = table(['Order','Customer','Status','Total']);
        const lines = table(['Product','Quantity','Unit price','']);
        const stock = table(['SKU','Product','On hand','Reserved','Available','Price','']);
        const invoice = table(['Order','Amount','Status']);
        const history = table(['Date','Action','Details']);
        const clients = table(['Customer','Email','City']);
        function row(t, values, press) {
            const item = new ColumnListItem({
                type: press ? 'Active' : 'Inactive',
                cells: values.map(v => v == null || typeof v === 'string' || typeof v === 'number'
                    ? new Text({text: String(v ?? '')}) : v)
            });
            if (typeof press === 'function') item.attachPress(press);
            t.addItem(item);
        }
        const btn = (text, fn, type) => new Button({text, type:type||'Default', press:fn}).addStyleClass('sapUiTinyMarginEnd');
        const name = id => customers.find(c=>c.ID===id)?.name || id;
        const productName = id => products.find(p=>p.ID===id)?.name || id;
        const steps = {DRAFT:['submit','cancel'],PENDING:['approve','reject','cancel'],APPROVED:['ship','cancel'],SHIPPED:['invoice'],INVOICED:['pay']};
        async function run(fn) {
            if (busy) return;
            busy = true; page.setBusy(true);
            try { await fn(); } catch(e) { console.error(e); MessageBox.error(e.message); }
            finally { busy=false; page.setBusy(false); }
        }
        function fill(select, records, format) {
            const previous=select.getSelectedKey(); select.destroyItems();
            records.forEach(r=>select.addItem(new Item({key:r.ID,text:format(r)})));
            if(records.some(r=>r.ID===previous)) select.setSelectedKey(previous);
        }
        async function refresh() {
            [customers,products,orders,invoices,summary]=await Promise.all(['Customers','Products','Orders?$orderby=createdAt desc','Invoices','summary()'].map(p=>request(p)));
            fill(customer,customers,c=>c.name); fill(product,products,p=>`${p.sku} — ${p.name}`);
            renderTables();
            renderDashboard();
            await showOrder();
        }
        function renderTables() {
            [orderTable,stock,invoice,clients].forEach(t=>t.destroyItems());
            filtered('orders',orders,o=>[name(o.customer_ID),o.ID,o.status]).forEach(o=>row(orderTable,[o.ID.slice(0,8),name(o.customer_ID),statusCell(o.status),euro(o.revenueCents)],()=>run(async()=>{selected=o.ID;await showOrder();})));
            filtered('inventory',products,p=>[p.name,p.sku]).forEach(p=>row(stock,[p.sku,p.name,p.stock,p.reserved,new ObjectStatus({text:String(p.stock-p.reserved),state:p.stock-p.reserved<=10?'Warning':'Success'}),euro(p.priceCents),btn('Restock',()=>form('Restock '+p.sku,[['quantity','Quantity','Number']],v=>request('restock',{product:p.ID,quantity:Number(v.quantity)})))]));
            filtered('invoices',invoices,i=>[i.order_ID,i.status]).forEach(i=>row(invoice,[i.order_ID.slice(0,8),euro(i.amountCents),statusCell(i.status)]));
            filtered('customers',customers,c=>[c.name,c.email,c.city]).forEach(c=>row(clients,[c.name,c.email||'',c.city||'']));
        }
        function renderDashboard() {
            metrics.destroyItems(); analytics.destroyItems(); recent.destroyItems(); alerts.destroyItems();
            const cards=[['Orders',summary.orders,'sales-order'],['Awaiting approval',summary.pendingApproval,'pending'],['Invoiced',euro(summary.invoicedCents),'receipt'],['Paid',euro(summary.paidCents),'money-bills'],['Gross profit',euro(summary.profitCents),'trend-up'],['Open invoices',summary.openInvoices,'document']];
            cards.forEach(([label,value,icon])=>metrics.addItem(new VBox({items:[new Icon({src:'sap-icon://'+icon,size:'1.25rem'}),new Text({text:label}),new Title({text:String(value),level:'H2'})]}).addStyleClass('otcKpi')));
            const revenue=Number(summary.invoicedCents)||0, profit=Number(summary.profitCents)||0;
            const margin=revenue?profit/revenue*100:0;
            const cost=revenue-profit;
            const amounts=[['Revenue',revenue,'revenue'],['Product costs',cost,'cost'],['Gross profit',profit,'profit']];
            const max=Math.max(1,...amounts.map(a=>Math.abs(a[1])));
            const financial=new VBox({items:[new Text({text:revenue?margin.toFixed(2)+'% gross margin':'No invoiced sales'}).addStyleClass('otcChartHeadline')]});
            amounts.forEach(([label,value,kind])=>{
                const width=Math.abs(value)/max*100;
                financial.addItem(new HBox({justifyContent:'SpaceBetween',items:[new Text({text:label}),new Text({text:euro(value)})]}).addStyleClass('otcChartLabel'));
                financial.addItem(new HTML({content:`<div class="otcBarTrack" aria-hidden="true"><div class="otcBar ${kind}" style="width:${width}%"></div></div>`}));
            });
            const colors=['#8292a6','#d99a22','#367fc4','#796cc2','#1699a5','#29945a','#b95353','#a46b89'];
            const statuses=['DRAFT','PENDING','APPROVED','SHIPPED','INVOICED','PAID','CANCELLED','REJECTED'];
            let offset=0;
            const segments=[];
            const distribution=new VBox();
            statuses.forEach((status,i)=>{
                const count=orders.filter(o=>o.status===status).length;
                if(!count)return;
                const end=offset+count/orders.length*100;
                segments.push(`${colors[i]} ${offset}% ${end}%`); offset=end;
                distribution.addItem(new HBox({alignItems:'Center',items:[new HTML({content:`<span class="otcLegendDot" style="background:${colors[i]}"></span>`}),new Text({text:status+' · '+count})]}).addStyleClass('otcLegendRow'));
            });
            const ring=new HTML({content:`<div class="otcRing" style="background:${segments.length?'conic-gradient('+segments.join(',')+')':'var(--sapGroup_ContentBorderColor)'}" role="img" aria-label="${orders.length} total orders"><div class="otcRingCenter"><strong>${orders.length}</strong><span>Orders</span></div></div>`});
            if(!orders.length) distribution.addItem(new Text({text:'No orders yet'}));
            const statusChart=new HBox({wrap:'Wrap',alignItems:'Center',items:[ring,distribution]}).addStyleClass('otcStatusChart');
            [panel('Profitability',financial),panel('Order status',statusChart)].forEach(p=>{
                p.setWidth('100%'); p.setLayoutData(new FlexItemData({growFactor:1,shrinkFactor:1,baseSize:'0%'})); analytics.addItem(p);
            });
            orders.slice(0,5).forEach(o=>row(recent,[o.ID.slice(0,8),name(o.customer_ID),statusCell(o.status),euro(o.revenueCents)],()=>run(async()=>{selected=o.ID;tabs.setSelectedKey('orders');await showOrder();})));
            const low=products.filter(p=>p.stock-p.reserved<=10);
            if(!low.length) alerts.addItem(new Text({text:'No low-stock products.'}));
            low.forEach(p=>alerts.addItem(new ObjectStatus({text:p.sku+' · '+p.name+' — '+(p.stock-p.reserved)+' available',state:'Warning',icon:'sap-icon://alert'})));
        }
        async function showOrder() {
            const o=orders.find(o=>o.ID===selected); detail.setVisible(!!o); if(!o)return;
            heading.setText(`Order ${o.ID.slice(0,8)} · ${name(o.customer_ID)} · ${o.status}`);
            total.setText(`Net sales ${euro(o.revenueCents)} | Cost ${euro(o.costCents)} | Margin ${euro(o.revenueCents-o.costCents)}`);
            timeline.destroyItems();
            const lifecycle=['DRAFT','PENDING','APPROVED','SHIPPED','INVOICED','PAID'];
            const current=lifecycle.indexOf(o.status);
            lifecycle.forEach((stage,i)=>timeline.addItem(new ObjectStatus({text:stage,icon:current>=0&&i<current?'sap-icon://accept':i===current?'sap-icon://pending':'sap-icon://circle-task',state:current>=0&&i<current?'Success':i===current?'Information':'None'}).addStyleClass('otcStage')));
            if(current<0) timeline.addItem(statusCell(o.status));
            actions.destroyItems();
            (steps[o.status]||[]).forEach(step=>actions.addItem(btn(step[0].toUpperCase()+step.slice(1),()=>run(async()=>{await request('transition',{orderID:o.ID,step});await refresh();}),step==='approve'?'Emphasized':undefined)));
            addBar.setVisible(o.status==='DRAFT');
            const [items,events]=await Promise.all([request(`OrderItems?$filter=order_ID eq ${o.ID}`),request(`Events?$filter=order_ID eq ${o.ID}&$orderby=occurredAt desc`)]);
            lines.destroyItems();history.destroyItems();
            items.forEach(i=>row(lines,[productName(i.product_ID),i.quantity,euro(i.priceCents),new Button({text:'Remove',visible:o.status==='DRAFT',press:()=>run(async()=>{await request('removeItem',{orderID:o.ID,itemID:i.ID});await refresh();})})]));
            events.forEach(e=>row(history,[new Date(e.occurredAt).toLocaleString(),e.action,e.detail||'']));
        }
        function form(title, fields, submit) {
            const inputs={}; const content=new VBox().addStyleClass('sapUiSmallMargin');
            fields.forEach(([key,label,type])=>{inputs[key]=new Input({type:type||'Text'});content.addItem(new Label({text:label,labelFor:inputs[key]}));content.addItem(inputs[key]);});
            const dialog=new Dialog({title,content:[content],beginButton:btn('Save',()=>run(async()=>{const v=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.getValue()]));await submit(v);dialog.close();await refresh();MessageToast.show('Saved');}),'Emphasized'),endButton:btn('Cancel',()=>dialog.close()),afterClose:()=>dialog.destroy()}); dialog.open();
        }
        const addBar=new HBox({wrap:'Wrap',items:[product,qty,btn('Add item',()=>run(async()=>{await request('addItem',{orderID:selected,product:product.getSelectedKey(),quantity:Number(qty.getValue())});await refresh();}))]});
        [heading,total,timeline,actions,addBar,lines,new Title({text:'Order history',level:'H4'}).addStyleClass('sapUiSmallMarginTop'),history].forEach(c=>detail.addItem(c));
        const newOrder=new HBox({wrap:'Wrap',items:[customer,btn('New order',()=>run(async()=>{const o=await request('createOrder',{customer:customer.getSelectedKey()});selected=o.ID;await refresh();}),'Emphasized')]});
        const tabs=new IconTabBar({expandable:false,items:[
            new IconTabFilter({key:'overview',text:'Overview',content:[metrics,analytics,panel('Recent sales orders',recent),panel('Low-stock alerts (10 units or fewer)',alerts)]}),
            new IconTabFilter({key:'orders',text:'Sales orders',content:[newOrder,searchable('orders'),orderTable,detail]}),
            new IconTabFilter({text:'Inventory',content:[btn('New product',()=>form('New product',[['sku','SKU'],['name','Name'],['price','Unit price (EUR)','Number'],['cost','Unit cost (EUR)','Number'],['stock','Opening stock','Number']],v=>request('createProduct',{sku:v.sku,name:v.name,priceCents:Math.round(Number(v.price)*100),costCents:Math.round(Number(v.cost)*100),stock:Number(v.stock)}))),searchable('inventory'),stock]}),
            new IconTabFilter({text:'Customers',content:[btn('New customer',()=>form('New customer',[['name','Name'],['email','Email','Email'],['city','City']],v=>request('createCustomer',v))),searchable('customers'),clients]}),
            new IconTabFilter({text:'Invoices',content:[searchable('invoices'),invoice]})
        ]});
        const themeButton=new Button({icon:'sap-icon://palette',text:'Dark mode',tooltip:'Switch colour theme',press:()=>{
            const next=Theming.getTheme()==='sap_horizon_dark'?'sap_horizon':'sap_horizon_dark';
            Theming.setTheme(next); updateThemeButton(next);
            try{localStorage.setItem('otc-theme',next);}catch(e){}
        }});
        function updateThemeButton(theme){
            themeButton.setIcon('sap-icon://palette');
            themeButton.setText(theme==='sap_horizon_dark'?'Light mode':'Dark mode');
            themeButton.setTooltip(theme==='sap_horizon_dark'?'Switch to light mode':'Switch to dark mode');
        }
        const page=new Page({title:'Order-to-Cash Management',headerContent:[themeButton,new Button({icon:'sap-icon://refresh',text:'Refresh',press:()=>run(refresh)})],content:[tabs]}).addStyleClass('otcPage');
        const app=new App({pages:[page]}); try{if(localStorage.getItem('otc-theme')==='sap_horizon_dark')Theming.setTheme('sap_horizon_dark');}catch(e){} updateThemeButton(Theming.getTheme()); run(refresh); return app;
    }
    return {create};
});