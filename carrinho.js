
const CART_STORAGE_KEY = "campos_gerais_carrinho_v1";

const cartContent = document.getElementById("cart-content");

let products = [];
let cart = loadCart();

function loadCart() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(CART_STORAGE_KEY) || "[]"
        );

        if (!Array.isArray(saved)) return new Map();

        return new Map(
            saved.filter(entry =>
                Array.isArray(entry) &&
                Number.isSafeInteger(entry[0]) &&
                entry[0] > 0 &&
                Number.isSafeInteger(entry[1]) &&
                entry[1] > 0
            )
        );
    } catch {
        return new Map();
    }
}

function saveCart() {
    localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify([...cart.entries()])
    );
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    }[character]));
}

function validPrice(product) {
    const price = Number(product.preco);

    return product.preco !== null &&
        product.preco !== "" &&
        Number.isFinite(price) &&
        price >= 0;
}

function money(value) {
    return Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function renderCart() {
    const selectedProducts = products.filter(product =>
        cart.has(Number(product.id))
    );

    if (selectedProducts.length === 0) {
        cartContent.innerHTML = `
            <div class="empty-cart">
                <h2>Seu carrinho está vazio</h2>
                <p>
                    Você ainda não adicionou nenhum produto.
                    Explore nosso catálogo e escolha os produtos para seu pet.
                </p>
                <a href="produtos.html">Explorar produtos</a>
            </div>
        `;
        return;
    }

    let totalItems = 0;
    let total = 0;
    let hasUnknownPrice = false;

    const itemsHTML = selectedProducts.map(product => {
        const id = Number(product.id);
        const quantity = cart.get(id);
        const stock = Number(product.estoque);
        const priceAvailable = validPrice(product);
        const price = priceAvailable ? Number(product.preco) : 0;
        const subtotal = price * quantity;

        totalItems += quantity;
        total += subtotal;

        if (!priceAvailable) {
            hasUnknownPrice = true;
        }

        return `
            <article class="cart-item">
                <img
                    src="${escapeHTML(product.imagem || "https://placehold.co/300x300/edf4ec/14532d?text=Produto")}"
                    alt="${escapeHTML(product.nome)}"
                >

                <div>
                    <span class="cart-item-category">
                        ${escapeHTML(product.categoria || "Outros")}
                    </span>

                    <h3>${escapeHTML(product.nome)}</h3>

                    <div class="cart-item-price">
                        ${priceAvailable ? money(price) : "Consultar preço"}
                    </div>

                    <div class="quantity-control">
                        <button
                            type="button"
                            data-action="decrease"
                            data-id="${id}"
                            aria-label="Diminuir quantidade"
                        >−</button>

                        <span class="quantity-value">${quantity}</span>

                        <button
                            type="button"
                            data-action="increase"
                            data-id="${id}"
                            aria-label="Aumentar quantidade"
                            ${quantity >= stock ? "disabled" : ""}
                        >+</button>
                    </div>

                    <button
                        type="button"
                        class="remove-item"
                        data-action="remove"
                        data-id="${id}"
                    >
                        Remover produto
                    </button>
                </div>

                <div class="item-subtotal">
                    <small>Subtotal</small>
                    <strong>
                        ${priceAvailable ? money(subtotal) : "A consultar"}
                    </strong>
                </div>
            </article>
        `;
    }).join("");

    cartContent.innerHTML = `
        <div class="cart-layout">

            <section class="cart-items" aria-label="Produtos no carrinho">
                ${itemsHTML}
            </section>

            <aside class="cart-summary-box">
                <h2>Resumo da compra</h2>

                <div class="summary-line">
                    <span>Quantidade de itens</span>
                    <strong>${totalItems}</strong>
                </div>

                <div class="summary-line">
                    <span>Produtos selecionados</span>
                    <strong>${selectedProducts.length}</strong>
                </div>

                <div class="summary-total">
                    <span>Total</span>
                    <strong>
                        ${hasUnknownPrice ? "A consultar" : money(total)}
                    </strong>
                </div>

                <a class="button" href="produtos.html">
                    Continuar comprando
                </a>

                <button
                    class="button button-secondary"
                    type="button"
                    id="clear-cart-page"
                >
                    Limpar carrinho
                </button>

                <p class="cart-notice">
                    O valor final e a disponibilidade dos produtos
                    deverão ser confirmados pela loja.
                </p>
            </aside>

        </div>
    `;
}

cartContent.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");

    if (!button) return;

    const id = Number(button.dataset.id);
    const action = button.dataset.action;
    const product = products.find(item => Number(item.id) === id);

    if (!product || !cart.has(id)) return;

    const quantity = cart.get(id);
    const stock = Number(product.estoque);

    if (action === "increase" && quantity < stock) {
        cart.set(id, quantity + 1);
    }

    if (action === "decrease") {
        if (quantity <= 1) {
            cart.delete(id);
        } else {
            cart.set(id, quantity - 1);
        }
    }

    if (action === "remove") {
        cart.delete(id);
    }

    saveCart();
    renderCart();
});

cartContent.addEventListener("click", event => {
    if (event.target.closest("#clear-cart-page")) {
        cart.clear();
        saveCart();
        renderCart();
    }
});

async function loadProducts() {
    try {
        const response = await fetch("/api/produtos");

        if (!response.ok) {
            throw new Error("Não foi possível carregar os produtos.");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("Resposta inválida da API.");
        }

        products = data;

        // Remove produtos que não existem mais ou estão sem estoque.
        for (const [id, quantity] of cart.entries()) {
            const product = products.find(
                item => Number(item.id) === id
            );

            const stock = Number(product?.estoque);

            if (!product || !Number.isFinite(stock) || stock <= 0) {
                cart.delete(id);
            } else if (quantity > stock) {
                cart.set(id, stock);
            }
        }

        saveCart();
        renderCart();

    } catch (error) {
        console.error(error);

        cartContent.innerHTML = `
            <div class="empty-cart">
                <h2>Não foi possível carregar o carrinho</h2>
                <p>Tente atualizar a página novamente.</p>
                <button class="button" onclick="location.reload()">
                    Tentar novamente
                </button>
            </div>
        `;
    }
}

loadProducts();
