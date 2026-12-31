// node_modules/@preact/signals-core/dist/signals-core.module.js
var i = Symbol.for("preact-signals");
function t() {
	if (!(v > 1)) {
		var i, t = !1;
		(function() {
			var i = c;
			c = void 0;
			while (void 0 !== i) {
				var t = i.S;
				if (t.v === i.v) {
					for (var r = t.t; void 0 !== r; r = r.x) if (r.i === i.i) r.i = t.i;
				}
				i = i.o;
			}
		})();
		while (void 0 !== h) {
			var r = h;
			h = void 0;
			s++;
			while (void 0 !== r) {
				var n = r.u;
				r.u = void 0;
				r.f &= -3;
				if (!(8 & r.f) && w(r)) try {
					r.c();
				} catch (r) {
					if (!t) {
						i = r;
						t = !0;
					}
				}
				r = n;
			}
		}
		s = 0;
		v--;
		if (t) throw i;
	} else v--;
}
var n;
var o = void 0;
function f(i) {
	var t = o, r = n;
	o = void 0;
	n = void 0;
	try {
		return i();
	} finally {
		o = t;
		n = r;
	}
}
var h = void 0;
var v = 0;
var s = 0;
var u = 0;
var c = void 0;
var a = 0;
function d(i) {
	if (void 0 !== o) {
		var t = i.n;
		if (void 0 === t || t.t !== o) {
			t = {
				i: 0,
				S: i,
				p: o.s,
				n: void 0,
				t: o,
				e: void 0,
				x: void 0,
				r: t
			};
			if (void 0 !== o.s) o.s.n = t;
			o.s = t;
			i.n = t;
			if (32 & o.f) i.S(t);
			return t;
		} else if (-1 === t.i) {
			t.i = 0;
			if (void 0 !== t.n) {
				t.n.p = t.p;
				if (void 0 !== t.p) t.p.n = t.n;
				t.p = o.s;
				t.n = void 0;
				o.s.n = t;
				o.s = t;
			}
			return t;
		}
	}
}
function l(i, t) {
	this.v = i;
	this.i = 0;
	this.n = void 0;
	this.t = void 0;
	this.l = 0;
	this.W = null == t ? void 0 : t.watched;
	this.Z = null == t ? void 0 : t.unwatched;
	this.name = null == t ? void 0 : t.name;
}
l.prototype.brand = i;
l.prototype.h = function() {
	return !0;
};
l.prototype.S = function(i) {
	var t = this, r = this.t;
	if (r !== i && void 0 === i.e) {
		i.x = r;
		this.t = i;
		if (void 0 !== r) r.e = i;
		else f(function() {
			var i;
			null == (i = t.W) || i.call(t);
		});
	}
};
l.prototype.U = function(i) {
	var t = this;
	if (void 0 !== this.t) {
		var r = i.e, n = i.x;
		if (void 0 !== r) {
			r.x = n;
			i.e = void 0;
		}
		if (void 0 !== n) {
			n.e = r;
			i.x = void 0;
		}
		if (i === this.t) {
			this.t = n;
			if (void 0 === n) f(function() {
				var i;
				null == (i = t.Z) || i.call(t);
			});
		}
	}
};
l.prototype.subscribe = function(i) {
	var t = this;
	return x(function() {
		var r = t.value;
		f(function() {
			return i(r);
		});
	}, { name: "sub" });
};
l.prototype.valueOf = function() {
	return this.value;
};
l.prototype.toString = function() {
	return this.value + "";
};
l.prototype.toJSON = function() {
	return this.value;
};
l.prototype.peek = function() {
	var i = this;
	return f(function() {
		return i.value;
	});
};
Object.defineProperty(l.prototype, "value", {
	get: function() {
		var i = d(this);
		if (void 0 !== i) i.i = this.i;
		return this.v;
	},
	set: function(i) {
		if (i !== this.v) {
			if (s > 100) throw new Error("Cycle detected");
			(function(i) {
				if (0 !== v && 0 === s) {
					if (i.l !== u) {
						i.l = u;
						c = {
							S: i,
							v: i.v,
							i: i.i,
							o: c
						};
					}
				}
			})(this);
			this.v = i;
			this.i++;
			a++;
			v++;
			try {
				for (var r = this.t; void 0 !== r; r = r.x) r.t.N();
			} finally {
				t();
			}
		}
	}
});
function y(i, t) {
	return new l(i, t);
}
function w(i) {
	for (var t = i.s; void 0 !== t; t = t.n) if (t.S.i !== t.i || !t.S.h() || t.S.i !== t.i) return !0;
	return !1;
}
function b(i) {
	for (var t = i.s; void 0 !== t; t = t.n) {
		var r = t.S.n;
		if (void 0 !== r) t.r = r;
		t.S.n = t;
		t.i = -1;
		if (void 0 === t.n) {
			i.s = t;
			break;
		}
	}
}
function _(i) {
	var t = i.s, r = void 0;
	while (void 0 !== t) {
		var n = t.p;
		if (-1 === t.i) {
			t.S.U(t);
			if (void 0 !== n) n.n = t.n;
			if (void 0 !== t.n) t.n.p = n;
		} else r = t;
		t.S.n = t.r;
		if (void 0 !== t.r) t.r = void 0;
		t = n;
	}
	i.s = r;
}
function j(i, t) {
	l.call(this, void 0, t);
	this.x = i;
	this.s = void 0;
	this.g = a - 1;
	this.f = 4;
}
j.prototype = new l();
j.prototype.h = function() {
	this.f &= -3;
	if (1 & this.f) return !1;
	if (32 == (36 & this.f)) return !0;
	this.f &= -5;
	if (this.g === a) return !0;
	this.g = a;
	this.f |= 1;
	if (this.i > 0 && !w(this)) {
		this.f &= -2;
		return !0;
	}
	var i = o;
	try {
		b(this);
		o = this;
		var t = this.x();
		if (16 & this.f || this.v !== t || 0 === this.i) {
			this.v = t;
			this.f &= -17;
			this.i++;
		}
	} catch (i) {
		this.v = i;
		this.f |= 16;
		this.i++;
	}
	o = i;
	_(this);
	this.f &= -2;
	return !0;
};
j.prototype.S = function(i) {
	if (void 0 === this.t) {
		this.f |= 36;
		for (var t = this.s; void 0 !== t; t = t.n) t.S.S(t);
	}
	l.prototype.S.call(this, i);
};
j.prototype.U = function(i) {
	if (void 0 !== this.t) {
		l.prototype.U.call(this, i);
		if (void 0 === this.t) {
			this.f &= -33;
			for (var t = this.s; void 0 !== t; t = t.n) t.S.U(t);
		}
	}
};
j.prototype.N = function() {
	if (!(2 & this.f)) {
		this.f |= 6;
		for (var i = this.t; void 0 !== i; i = i.x) i.t.N();
	}
};
Object.defineProperty(j.prototype, "value", { get: function() {
	if (1 & this.f) throw new Error("Cycle detected");
	var i = d(this);
	this.h();
	if (void 0 !== i) i.i = this.i;
	if (16 & this.f) throw this.v;
	return this.v;
} });
function O(i, t) {
	return new j(i, t);
}
function p(i) {
	var r = i.j;
	i.j = void 0;
	if ("function" == typeof r) {
		v++;
		var n = o;
		o = void 0;
		try {
			r();
		} catch (t) {
			i.f &= -2;
			i.f |= 8;
			g(i);
			throw t;
		} finally {
			o = n;
			t();
		}
	}
}
function g(i) {
	for (var t = i.s; void 0 !== t; t = t.n) t.S.U(t);
	i.x = void 0;
	i.s = void 0;
	p(i);
}
function S(i) {
	if (o !== this) throw new Error("Out-of-order effect");
	_(this);
	o = i;
	this.f &= -2;
	try {
		if (8 & this.f) g(this);
	} finally {
		t();
	}
}
function m(i, t) {
	this.x = i;
	this.j = void 0;
	this.s = void 0;
	this.u = void 0;
	this.f = 32;
	this.name = null == t ? void 0 : t.name;
	if (n) n.push(this);
}
m.prototype.c = function() {
	var i = this.S();
	try {
		if (8 & this.f) return;
		if (void 0 === this.x) return;
		var t = this.x();
		if ("function" == typeof t) this.j = t;
	} finally {
		i();
	}
};
m.prototype.S = function() {
	if (1 & this.f) throw new Error("Cycle detected");
	this.f |= 1;
	this.f &= -9;
	p(this);
	b(this);
	v++;
	var i = o;
	o = this;
	return S.bind(this, i);
};
m.prototype.N = function() {
	if (!(2 & this.f)) {
		this.f |= 2;
		this.u = h;
		h = this;
	}
};
m.prototype.d = function() {
	this.f |= 8;
	if (!(1 & this.f)) g(this);
};
m.prototype.dispose = function() {
	this.d();
};
function x(i, t) {
	var r = new m(i, t);
	try {
		r.c();
	} catch (i) {
		r.d();
		throw i;
	}
	var n = r.d.bind(r);
	n[Symbol.dispose] = n;
	return n;
}

// node_modules/ui/jsx-runtime.js
const PATH = Symbol();
const SCOPE = Symbol();
const POINTED = Symbol();
const names = (scope = "", path = "", state = {}) => new Proxy(state, { get: (s, key) => key === PATH ? path : key === SCOPE ? scope : typeof key === "symbol" ? s[key] : s[key] ??= names(scope, path ? path + "." + key : key) });
const kids = (c) => c === void 0 ? [] : [c].flat(1e400);
const jsx = (tag, { children, ref, ...attrs }) => {
	if (typeof tag === "function") return tag({
		children,
		ref,
		...attrs
	});
	for (const k in attrs) if (typeof attrs[k] === "object") attrs[k][POINTED] = true;
	return {
		tag,
		ref,
		attrs,
		children: kids(children)
	};
};
const jsxs = jsx;
const For = ({ ref, children }) => jsx("template", {
	ref,
	children: children(names(ref[SCOPE] + ref[PATH] + "."))
});

// src/card.tsx
const Card = ({ ref: { image, title, currencies } }) => /* @__PURE__ */ jsxs("article", { children: [
	/* @__PURE__ */ jsx("img", {
		ref: image,
		alt: "",
		width: "160"
	}),
	/* @__PURE__ */ jsx("h2", { ref: title }),
	/* @__PURE__ */ jsx("ul", { children: /* @__PURE__ */ jsx(For, {
		ref: currencies,
		children: ({ money }) => /* @__PURE__ */ jsx("li", { ref: money })
	}) })
] });
const useCard = ({ image, title, currencies }, country) => {
	image.attr("src", () => country.value.image);
	title.text(() => country.value.name);
	currencies.each(() => country.value.currencies, ({ code }) => code, ({ money }, { value }) => {
		money.text(() => `${value.name} (${value.symbol})`);
	});
};

// src/check.tsx
const Rows = ({ ref: { rows } }) => /* @__PURE__ */ jsx("main", { children: /* @__PURE__ */ jsx(For, {
	ref: rows,
	children: ({ field, box }) => /* @__PURE__ */ jsxs("p", { children: [/* @__PURE__ */ jsx("input", { ref: field }), /* @__PURE__ */ jsx("input", {
		ref: box,
		type: "checkbox"
	})] })
}) });
const log = [];
const useRows = ({ rows }, items) => {
	rows.each(() => items.value, (k) => k, ({ field, box }, item) => {
		box.prop("checked", () => false);
		field.on("input", ({ currentTarget }) => {
			log.push(item.value + " got " + currentTarget.value);
		});
	});
};
const useBroken = (refs, ticks) => {
	refs.a.text(() => {
		log.push("effect " + ticks.value);
		return "x";
	});
	refs.a.on("click", () => log.push("click"));
	refs.typo.text(() => "y");
};

// ui/client.fixed.js
let setup = 0;
const guard = (source) => ({
	get value() {
		if (setup) throw new Error("a reactive value was read while the hook was set up");
		return source.value;
	},
	peek: () => source.peek()
});
const during = (run) => {
	setup++;
	try {
		run();
	} finally {
		setup--;
	}
};
const calm = (run) => {
	const outer = setup;
	setup = 0;
	try {
		return run();
	} finally {
		setup = outer;
	}
};
const place = (parent, node, before) => parent.moveBefore && node.isConnected && parent.isConnected ? parent.moveBefore(node, before) : parent.insertBefore(node, before);
const collect = (el, map = /* @__PURE__ */ new Map()) => {
	const name = el.getAttribute("ref");
	if (name) map.set(name, el);
	for (const c of el.children) if (!c.hasAttribute("row")) collect(c, map);
	return map;
};
const methods = {
	text: (el, own, read) => own.push(calm(() => x(() => {
		const v = read();
		if (el.textContent !== v) el.textContent = v;
	}))),
	attr: (el, own, name, read) => own.push(calm(() => x(() => {
		const v = read();
		if (el.getAttribute(name) !== v) v === null ? el.removeAttribute(name) : el.setAttribute(name, v);
	}))),
	prop: (el, own, name, read) => own.push(calm(() => x(() => {
		const v = read();
		if (el[name] !== v) el[name] = v;
	}))),
	on: (el, own, type, listener) => {
		el.addEventListener(type, listener);
		own.push(() => el.removeEventListener(type, listener));
	},
	each: (el, own, read, key, hook) => {
		const name = el.getAttribute("ref"), rows = /* @__PURE__ */ new Map(), list = O(read), served = /* @__PURE__ */ new Map(), mounted = [];
		for (let n = el.nextElementSibling; n?.getAttribute("row") === name; n = n.nextElementSibling) served.set(n.getAttribute("key"), n);
		const drop = (k, row) => {
			row.own.forEach((stop) => stop());
			row.node.remove();
			rows.delete(k);
		};
		own.push(() => rows.forEach((row) => row.own.forEach((stop) => stop())));
		own.push(calm(() => x(() => {
			const items = list.value;
			f(() => {
				const keys = new Set(items.map(key));
				for (const [k, row] of rows) if (!keys.has(k)) drop(k, row);
				let previous = el;
				items.forEach((value, i) => {
					let row = rows.get(key(value));
					if (row) {
						row.item.value = value;
						row.index.value = i;
					} else {
						const name_ = String(key(value)), node = served.get(name_) ?? document.importNode(el.content, true).firstElementChild;
						served.delete(name_);
						node.setAttribute("row", name);
						node.setAttribute("key", name_);
						rows.set(key(value), row = {
							node,
							item: y(value),
							index: y(i),
							own: []
						});
						const { item, index, own: rowOwn } = row;
						rowOwn.mounted = [];
						during(() => hook(refs(collect(node), rowOwn), guard(item), guard(index)));
						mounted.push(rowOwn);
					}
					if (previous.nextElementSibling !== row.node) place(previous.parentNode, row.node, previous.nextSibling);
					previous = row.node;
				});
				served.forEach((node) => node.remove());
				served.clear();
				mounted.splice(0).forEach(settle);
			});
		})));
	},
	mounted: (el, own, run) => own.mounted.push(() => {
		const stop = run(el);
		if (stop) own.push(stop);
	}),
	when: (el, own, read, hook) => methods.each(el, own, () => [read()].filter((v) => v !== void 0), () => 0, hook)
};
const settle = (own) => own.mounted.splice(0).forEach((run) => run());
const refs = (map, own, path = "") => new Proxy({}, { get: (_, key) => {
	if (path && Object.hasOwn(methods, key)) return (...args) => {
		const el = map.get(path);
		if (!el) throw new Error("no ref \"" + path + "\"");
		return methods[key](el, own, ...args);
	};
	return refs(map, own, path ? path + "." + key : key);
} });
const attach = (root, behavior, ...args) => {
	const typed = [...root.querySelectorAll("input")].filter((i) => i.value !== i.defaultValue).map((i) => [i, i.value]), own = [];
	own.mounted = [];
	try {
		during(() => behavior(refs(collect(root), own), ...args));
	} catch (error) {
		own.forEach((stop) => stop());
		throw error;
	}
	settle(own);
	for (const [input, value] of typed) {
		input.value = value;
		input.dispatchEvent(new InputEvent("input", { bubbles: true }));
	}
	return () => own.forEach((stop) => stop());
};

export { Card, Rows, attach, log, y as signal, useBroken, useCard, useRows };