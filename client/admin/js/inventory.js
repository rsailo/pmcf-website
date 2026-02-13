let data = [];

function render(list=data){

let body = document.getElementById("tableBody");
body.innerHTML="";

list.forEach((i,index)=>{

body.innerHTML += `
<tr>
<td>${i.item}</td>
<td>${i.brand || "-"}</td>
<td>${i.qty}</td>
<td>${i.category || "Other"}</td>
<td>${i.location || "-"}</td>
<td><span class="status-pill ${i.status}">${i.status}</span></td>
<td><button onclick="del(${index})">Delete</button></td>
</tr>
`;

});

updateStats(list);
}

function updateStats(list){

totalCount.innerText = list.length;
heroTotal.innerText = list.length;

fCount.innerText = list.filter(x=>x.status=="F").length;
nfCount.innerText = list.filter(x=>x.status=="NF").length;
sCount.innerText = list.filter(x=>x.status=="S").length;

}

function applyFilters(){

let search = searchInput.value.toLowerCase();
let status = statusFilter.value;
let category = categoryFilter.value;
let sort = sortSelect.value;

let filtered = data.filter(i => {

return i.item.toLowerCase().includes(search) &&
(!status || i.status == status) &&
(!category || i.category == category);

});

if(sort=="nameAsc") filtered.sort((a,b)=>a.item.localeCompare(b.item));
if(sort=="nameDesc") filtered.sort((a,b)=>b.item.localeCompare(a.item));
if(sort=="qtyHigh") filtered.sort((a,b)=>b.qty-a.qty);
if(sort=="qtyLow") filtered.sort((a,b)=>a.qty-b.qty);

render(filtered);

}

searchInput.oninput = applyFilters;
statusFilter.onchange = applyFilters;
categoryFilter.onchange = applyFilters;
sortSelect.onchange = applyFilters;

function del(i){
data.splice(i,1);
applyFilters();
}

/* CSV EXPORT */

exportBtn.onclick = () => {

let csv = "Item,Brand,Qty,Category,Location,Status\n";

data.forEach(i=>{
csv += `${i.item},${i.brand},${i.qty},${i.category},${i.location},${i.status}\n`;
});

let blob = new Blob([csv]);
let a = document.createElement("a");
a.href = URL.createObjectURL(blob);
a.download = "inventory.csv";
a.click();

};

/* CSV IMPORT */

csvInput.addEventListener("change", function(e){

const file = e.target.files[0];
if(!file) return;

const reader = new FileReader();

reader.onload = function(evt){

const text = evt.target.result;
const rows = text.split("\n").slice(1);

data = rows.map(r=>{
const c = r.split(",");

return {
item: c[1] || "",
brand: c[2] || "",
qty: Number(c[3]) || 0,
category: c[4] || "Other",
location: c[6] || "",
status: c[11] || "NR"
};
}).filter(x=>x.item);

applyFilters();

};

reader.readAsText(file);

});

render();
