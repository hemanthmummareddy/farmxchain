package com.farmxchain.repository;

import com.farmxchain.model.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;

public interface OrderRepository extends JpaRepository<Order, Long> {

    List<Order> findByFarmerUniqueId(String farmerUniqueId);

    List<Order> findByBuyerUniqueId(String buyerUniqueId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select existingOrder from Order existingOrder where existingOrder.id = :id")
    Optional<Order> findByIdForUpdate(@Param("id") Long id);
}
