// db.js - funciones de acceso a Firestore
import { collection, getDocs, addDoc, updateDoc, deleteDoc, onSnapshot, query, doc, Timestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

export const exampleBooks = [
    { title: "Cien años de soledad", author: "Gabriel García Márquez", genre: "Novela", isbn: "978-030735044X" },
    { title: "La ciudad y los perros", author: "Mario Vargas Llosa", genre: "Novela", isbn: "978-8466336021" },
    { title: "Ficciones", author: "Jorge Luis Borges", genre: "Cuentos", isbn: "978-0802130303" },
    { title: "Juan de la Rosa", author: "Nataniel Aguirre", genre: "Novela Histórica", isbn: "978-9990500155" },
    { title: "Raza de bronce", author: "Alcides Arguedas", genre: "Novela", isbn: "978-8437600327" },
    { title: "El principito", author: "Antoine de Saint-Exupéry", genre: "Infantil", isbn: "978-0156012195" },
    { title: "Don Quijote de la Mancha", author: "Miguel de Cervantes", genre: "Clásico", isbn: "978-8424117799" },
    { title: "Poemas", author: "Adela Zamudio", genre: "Poesía", isbn: "978-9990576082" },
    { title: "Historia de Bolivia", author: "Herbert S. Klein", genre: "Historia", isbn: "978-9997462025" },
    { title: "La Chaskañawi", author: "Carlos Medinaceli", genre: "Novela", isbn: "978-9990584148" }
];

export async function seedDatabaseIfEmpty(db, booksCollectionPath) {
    try {
        const booksCollection = collection(db, booksCollectionPath);
        const snapshot = await getDocs(booksCollection);

        if (snapshot.empty) {
            console.log('Base de datos vacía. Añadiendo libros de ejemplo...');
            for (const book of exampleBooks) {
                const newBook = {
                    ...book,
                    status: 'available',
                    borrowerName: null,
                    borrowerCI: null,
                    dueDate: null,
                    addedAt: Timestamp.now()
                };
                await addDoc(booksCollection, newBook);
            }
            console.log('Libros de ejemplo añadidos.');
            return { seeded: true, count: exampleBooks.length };
        } else {
            console.log('La base de datos ya tiene datos.');
            return { seeded: false };
        }
    } catch (e) {
        console.error('Error al sembrar la base de datos:', e);
        throw e;
    }
}

export function setupBookListener(db, booksCollectionPath, onUpdate, onError) {
    const q = query(collection(db, booksCollectionPath));
    return onSnapshot(q, (snapshot) => {
        const allBooks = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        if (typeof onUpdate === 'function') onUpdate(allBooks);
    }, (err) => {
        console.error('Error al escuchar cambios en libros:', err);
        if (typeof onError === 'function') onError(err);
    });
}

export async function addBook(db, booksCollectionPath, bookData) {
    try {
        await addDoc(collection(db, booksCollectionPath), bookData);
        return true;
    } catch (e) {
        console.error('Error al añadir libro:', e);
        throw e;
    }
}

export async function updateBook(db, booksCollectionPath, bookId, bookData) {
    try {
        const bookRef = doc(db, booksCollectionPath, bookId);
        await updateDoc(bookRef, bookData);
        return true;
    } catch (e) {
        console.error('Error al actualizar libro:', e);
        throw e;
    }
}

export async function deleteBook(db, booksCollectionPath, bookId) {
    try {
        const bookRef = doc(db, booksCollectionPath, bookId);
        await deleteDoc(bookRef);
        return true;
    } catch (e) {
        console.error('Error al eliminar libro:', e);
        throw e;
    }
}
