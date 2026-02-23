CREATE DATABASE IF NOT EXISTS app_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE app_db;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') DEFAULT 'user',
  bio TEXT,
  avatar_url VARCHAR(255) DEFAULT 'https://i.pravatar.cc/150'
);

CREATE TABLE IF NOT EXISTS posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  user_id INT NOT NULL,
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Données initiales
INSERT INTO users (username, email, password, role, bio, avatar_url) VALUES
('admin', 'admin@example.com', 'admin123', 'admin', 'Administrateur du site FakeBook.', 'https://i.pravatar.cc/150?img=1'),
('alice', 'alice@example.com', 'alice456', 'user', 'Passionnée de photographie et de voyages. 📸', 'https://i.pravatar.cc/150?img=5'),
('bob', 'bob@example.com', 'bob789', 'user', 'Développeur web, amateur de café et de code propre.', 'https://i.pravatar.cc/150?img=3');

INSERT INTO posts (user_id, title, content) VALUES
(1, 'Bienvenue sur FakeBook !', 'Bonjour à tous ! Ce réseau social est là pour que vous puissiez partager vos idées, vos photos et vos aventures. N''hésitez pas à commenter et interagir.'),
(2, 'Mon voyage à Tokyo', 'Je viens de rentrer de Tokyo et c''est une ville absolument incroyable ! Les temples, la gastronomie, la technologie... Tout est parfait. Je vous partage mes meilleures photos bientôt.'),
(3, 'Astuces JavaScript pour 2024', 'Voici quelques astuces JS que j''ai découvertes cette année : 1) L''opérateur ?? pour les valeurs nullish, 2) Optional chaining ?., 3) Les Web Workers pour le multithreading. Très utile au quotidien !'),
(2, 'Recette : Ramen maison', 'Après plusieurs essais, j''ai enfin réussi un ramen maison digne de ce nom ! La clé : bouillon de porc mijoté 12h, œufs marinés la nuit, et chashu porc braisé. Recette complète en commentaires.');

INSERT INTO comments (post_id, user_id, content) VALUES
(1, 2, 'Super initiative ! Hâte de voir les prochains posts.'),
(1, 3, 'Bienvenue à tous ! C''est cool ce projet.'),
(2, 3, 'J''adorerais visiter Tokyo un jour ! C''est sur ma bucket list.'),
(2, 1, 'Magnifique destination. Les photos seront les bienvenues !'),
(3, 2, 'Excellent article ! J''utilise déjà le optional chaining, ça change la vie.'),
(4, 1, 'La recette semble délicieuse, tu peux la partager ici ?');
